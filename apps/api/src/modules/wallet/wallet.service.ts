import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  Prisma,
  WalletTransactionStatus,
  WalletTransactionType,
} from "../../generated/prisma/client";
import { PaypingService } from "../payments/payping.service";
import {
  AdminWalletAmountDto,
  QueryAdminWalletsDto,
  QueryWalletTransactionsDto,
  UpdateWalletSettingsDto,
  UpdateWalletStatusDto,
} from "./dto/wallet.dto";

const SETTING_ID = "default";

export interface WalletEntryOptions {
  type: WalletTransactionType;
  reference?: string;
  description?: string | null;
  gateway?: string | null;
  createdBy?: string | null;
  metadata?: Prisma.InputJsonValue;
  /** Allow the entry even when the wallet is disabled (admin actions). */
  allowInactive?: boolean;
  /** Allow the balance to go negative (metered notification billing). */
  allowNegative?: boolean;
}

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);
  private readonly publicBaseUrl: string;
  private readonly webBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PaypingService,
    config: ConfigService,
  ) {
    this.webBaseUrl = (
      config.get<string>("payping.webBaseUrl") ?? "https://shomalicard.ir"
    ).replace(/\/+$/, "");
    this.publicBaseUrl = (
      config.get<string>("payping.publicBaseUrl") ?? this.webBaseUrl
    ).replace(/\/+$/, "");
  }

  // -------------------------------------------------------------------------
  // Settings
  // -------------------------------------------------------------------------

  async getSettings() {
    const existing = await this.prisma.walletSetting.findUnique({
      where: { id: SETTING_ID },
    });
    if (existing) {
      return existing;
    }
    try {
      return await this.prisma.walletSetting.create({
        data: { id: SETTING_ID },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return this.prisma.walletSetting.findUniqueOrThrow({
          where: { id: SETTING_ID },
        });
      }
      throw error;
    }
  }

  async updateSettings(dto: UpdateWalletSettingsDto, adminId: string) {
    const current = await this.getSettings();
    const minTopup = dto.minTopup ?? current.minTopup;
    const maxTopup = dto.maxTopup ?? current.maxTopup;
    const maxBalance = dto.maxBalance ?? current.maxBalance;
    if (minTopup > maxTopup) {
      throw new BadRequestException(
        "حداقل مبلغ واریز نمی‌تواند بیشتر از حداکثر باشد",
      );
    }
    if (maxBalance < maxTopup) {
      throw new BadRequestException(
        "سقف موجودی نمی‌تواند کمتر از حداکثر مبلغ واریز باشد",
      );
    }
    return this.prisma.walletSetting.update({
      where: { id: SETTING_ID },
      data: {
        isEnabled: dto.isEnabled ?? current.isEnabled,
        minTopup,
        maxTopup,
        maxBalance,
        updatedBy: adminId,
      },
    });
  }

  // -------------------------------------------------------------------------
  // User-facing
  // -------------------------------------------------------------------------

  async getOrCreateWallet(userId: string) {
    const existing = await this.prisma.wallet.findUnique({
      where: { userId },
    });
    if (existing) {
      return existing;
    }
    try {
      return await this.prisma.wallet.create({ data: { userId } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return this.prisma.wallet.findUniqueOrThrow({ where: { userId } });
      }
      throw error;
    }
  }

  async getOverview(userId: string) {
    const [wallet, settings, transactions] = await Promise.all([
      this.getOrCreateWallet(userId),
      this.getSettings(),
      this.prisma.walletTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);
    return {
      wallet,
      settings,
      transactions,
      effectiveActive: settings.isEnabled && wallet.isActive,
    };
  }

  async listTransactions(userId: string, query: QueryWalletTransactionsDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 100);
    const where: Prisma.WalletTransactionWhereInput = { userId };
    if (query.type) {
      where.type = query.type as WalletTransactionType;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.walletTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.walletTransaction.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async requestTopup(userId: string, amount: number) {
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("کیف پول در حال حاضر غیرفعال است");
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException("مبلغ واریز نامعتبر است");
    }
    if (amount < settings.minTopup || amount > settings.maxTopup) {
      throw new BadRequestException(
        `مبلغ واریز باید بین ${settings.minTopup} و ${settings.maxTopup} تومان باشد`,
      );
    }

    const wallet = await this.getOrCreateWallet(userId);
    if (!wallet.isActive) {
      throw new ForbiddenException("کیف پول شما غیرفعال است");
    }
    if (wallet.balance + amount > settings.maxBalance) {
      throw new BadRequestException(
        "با این مبلغ، موجودی کیف پول از سقف مجاز عبور می‌کند",
      );
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, phone: true, email: true, fullName: true },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    if (!this.payping.enabled) {
      throw new BadRequestException(
        "درگاه پرداخت تنظیم نشده است؛ برای افزایش اعتبار با پشتیبانی تماس بگیرید",
      );
    }

    const reference = this.generateReference("WTP");
    const transaction = await this.prisma.walletTransaction.create({
      data: {
        walletId: wallet.id,
        userId,
        type: WalletTransactionType.TOPUP,
        status: WalletTransactionStatus.PENDING,
        amount,
        balanceBefore: wallet.balance,
        balanceAfter: wallet.balance,
        reference,
        gateway: "PAYPING",
      },
    });

    const created = await this.payping.createPayment({
      amount,
      returnUrl: `${this.publicBaseUrl}/api/payments/payping/wallet`,
      clientRefId: reference,
      payerIdentity: user.phone ?? user.email ?? user.id,
      payerName: user.fullName,
      description: "افزایش اعتبار کیف پول",
    });
    if (!created.ok || !created.paymentUrl) {
      await this.prisma.walletTransaction.updateMany({
        where: { id: transaction.id, status: WalletTransactionStatus.PENDING },
        data: { status: WalletTransactionStatus.FAILED },
      });
      throw new BadRequestException(created.message);
    }
    return {
      paymentUrl: created.paymentUrl,
      transaction,
      settings,
    };
  }

  async handleTopupCallback(
    payload: Record<string, unknown>,
  ): Promise<{ redirectUrl: string }> {
    const callback = this.payping.parseCallback(payload);
    const successUrl = `${this.webBaseUrl}/dashboard/wallet?topup=success`;
    const failureUrl = `${this.webBaseUrl}/dashboard/wallet?topup=failed`;
    if (callback.status !== 1 || !callback.reference) {
      if (callback.reference) {
        await this.markTopupFailed(callback.reference);
      }
      return { redirectUrl: failureUrl };
    }

    const transaction = await this.prisma.walletTransaction.findUnique({
      where: { reference: callback.reference },
    });
    if (
      !transaction ||
      transaction.type !== WalletTransactionType.TOPUP ||
      transaction.status === WalletTransactionStatus.FAILED ||
      transaction.status === WalletTransactionStatus.REVERSED
    ) {
      return { redirectUrl: failureUrl };
    }
    if (transaction.status === WalletTransactionStatus.COMPLETED) {
      return { redirectUrl: successUrl };
    }
    if (
      callback.amount !== null &&
      callback.amount !== Math.abs(transaction.amount)
    ) {
      this.logger.warn(
        `Wallet topup amount mismatch for ${transaction.reference}: expected ${transaction.amount}, got ${callback.amount}`,
      );
      return { redirectUrl: failureUrl };
    }
    if (!callback.paymentCode || !callback.paymentRefId) {
      return { redirectUrl: failureUrl };
    }
    const verified = await this.payping.verifyPayment({
      paymentRefId: callback.paymentRefId,
      paymentCode: callback.paymentCode,
      amount: Math.abs(transaction.amount),
    });
    if (!verified.ok) {
      return { redirectUrl: failureUrl };
    }
    await this.completeTopup(transaction.id);
    return { redirectUrl: successUrl };
  }

  private async markTopupFailed(reference: string) {
    await this.prisma.walletTransaction.updateMany({
      where: { reference, status: WalletTransactionStatus.PENDING },
      data: { status: WalletTransactionStatus.FAILED },
    });
  }

  private async completeTopup(transactionId: string) {
    await this.prisma.$transaction(
      async (tx) => {
        const pending = await tx.walletTransaction.findUnique({
          where: { id: transactionId },
        });
        if (!pending || pending.status !== WalletTransactionStatus.PENDING) {
          return;
        }
        const wallet = await this.lockWallet(tx, pending.userId);
        const balanceBefore = wallet.balance;
        const balanceAfter = balanceBefore + pending.amount;
        await tx.walletTransaction.update({
          where: { id: pending.id },
          data: {
            status: WalletTransactionStatus.COMPLETED,
            balanceBefore,
            balanceAfter,
            completedAt: new Date(),
          },
        });
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: balanceAfter, version: { increment: 1 } },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  // -------------------------------------------------------------------------
  // Ledger core
  // -------------------------------------------------------------------------

  /**
   * Applies a signed amount to a user's wallet atomically. Positive amounts
   * credit, negative amounts debit. The wallet row is locked for the duration
   * of the transaction and a unique reference guarantees idempotency.
   */
  async applyEntry(
    userId: string,
    signedAmount: number,
    options: WalletEntryOptions,
  ) {
    if (!Number.isInteger(signedAmount) || signedAmount === 0) {
      throw new BadRequestException("مبلغ تراکنش نامعتبر است");
    }
    const reference = options.reference ?? this.generateReference("WAL");
    await this.getOrCreateWallet(userId);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const existing = await tx.walletTransaction.findUnique({
              where: { reference },
            });
            if (existing) {
              return existing;
            }
            const wallet = await this.lockWallet(tx, userId);
            if (!wallet.isActive && !options.allowInactive) {
              throw new ForbiddenException("کیف پول غیرفعال است");
            }
            const balanceBefore = wallet.balance;
            const balanceAfter = balanceBefore + signedAmount;
            if (balanceAfter < 0 && !options.allowNegative) {
              throw new BadRequestException("موجودی کیف پول کافی نیست");
            }
            const entry = await tx.walletTransaction.create({
              data: {
                walletId: wallet.id,
                userId,
                type: options.type,
                status: WalletTransactionStatus.COMPLETED,
                amount: signedAmount,
                balanceBefore,
                balanceAfter,
                reference,
                description: options.description ?? null,
                gateway: options.gateway ?? null,
                createdBy: options.createdBy ?? null,
                metadata: options.metadata,
                completedAt: new Date(),
              },
            });
            await tx.wallet.update({
              where: { id: wallet.id },
              data: { balance: balanceAfter, version: { increment: 1 } },
            });
            return entry;
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === "P2002") {
            const existing = await this.prisma.walletTransaction.findUnique({
              where: { reference },
            });
            if (existing) {
              return existing;
            }
          }
          if (error.code === "P2034" && attempt < 2) {
            continue;
          }
        }
        throw error;
      }
    }
    throw new BadRequestException("تراکنش کیف پول انجام نشد؛ دوباره تلاش کنید");
  }

  /**
   * Best-effort debit used for metered usage. Returns null when the wallet is
   * disabled or the balance is insufficient instead of throwing.
   */
  async tryChargeUsage(
    userId: string,
    amount: number,
    reference: string,
    description: string,
  ) {
    try {
      return await this.applyEntry(userId, -Math.abs(amount), {
        type: WalletTransactionType.USAGE_CHARGE,
        reference,
        description,
        gateway: "WALLET",
      });
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException
      ) {
        return null;
      }
      throw error;
    }
  }

  private async lockWallet(
    tx: Prisma.TransactionClient,
    userId: string,
  ) {
    await tx.$queryRaw`SELECT id FROM wallets WHERE "userId" = ${userId} FOR UPDATE`;
    return tx.wallet.findUniqueOrThrow({ where: { userId } });
  }

  // -------------------------------------------------------------------------
  // Admin
  // -------------------------------------------------------------------------

  async adminListWallets(query: QueryAdminWalletsDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 100);
    const where: Prisma.WalletWhereInput = {};
    if (query.search) {
      where.user = {
        OR: [
          { fullName: { contains: query.search, mode: "insensitive" } },
          { phone: { contains: query.search } },
          { email: { contains: query.search, mode: "insensitive" } },
        ],
      };
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.wallet.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: { id: true, fullName: true, phone: true, email: true },
          },
          _count: { select: { transactions: true } },
        },
      }),
      this.prisma.wallet.count({ where }),
    ]);
    return {
      items: items.map(({ _count, ...wallet }) => ({
        ...wallet,
        transactionCount: _count.transactions,
      })),
      total,
      page,
      pageSize,
    };
  }

  async adminWalletDetail(userId: string) {
    const wallet = await this.getOrCreateWallet(userId);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, phone: true, email: true },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    const transactions = await this.prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return { wallet, user, transactions };
  }

  async adminCredit(
    userId: string,
    dto: AdminWalletAmountDto,
    adminId: string,
  ) {
    return this.applyEntry(userId, Math.abs(dto.amount), {
      type: WalletTransactionType.ADMIN_CREDIT,
      description: dto.description?.trim() || "افزایش اعتبار توسط ادمین",
      createdBy: adminId,
      allowInactive: true,
    });
  }

  async adminDebit(
    userId: string,
    dto: AdminWalletAmountDto,
    adminId: string,
  ) {
    return this.applyEntry(userId, -Math.abs(dto.amount), {
      type: WalletTransactionType.ADMIN_DEBIT,
      description: dto.description?.trim() || "کاهش اعتبار توسط ادمین",
      createdBy: adminId,
      allowInactive: true,
    });
  }

  async adminSetActive(
    userId: string,
    dto: UpdateWalletStatusDto,
  ) {
    await this.getOrCreateWallet(userId);
    return this.prisma.wallet.update({
      where: { userId },
      data: { isActive: dto.isActive },
    });
  }

  async adminListTransactions(query: QueryWalletTransactionsDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where: Prisma.WalletTransactionWhereInput = {};
    if (query.type) {
      where.type = query.type as WalletTransactionType;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.walletTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: { select: { id: true, fullName: true, phone: true } },
        },
      }),
      this.prisma.walletTransaction.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  private generateReference(prefix: string): string {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`;
  }
}
