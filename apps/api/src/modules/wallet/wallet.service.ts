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
  NATIONAL_ID_MESSAGE,
  normalizeNationalId,
} from "../../common/utils/national-id";
import {
  AuditLogCategory,
  Prisma,
  WalletTransactionStatus,
  WalletTransactionType,
} from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import { PaypingService } from "../payments/payping.service";
import {
  AdminWalletAmountDto,
  QueryAdminWalletsDto,
  QueryWalletTransactionsDto,
  TransferWalletDto,
  UpdateWalletSettingsDto,
  UpdateWalletStatusDto,
} from "./dto/wallet.dto";

const SETTING_ID = "default";
const MIN_TRANSFER_AMOUNT = 1000;
const WALLET_IDENTITY_REQUIRED =
  "کیف پول پس از تایید کد ملی فعال می‌شود؛ ابتدا احراز هویت را تکمیل کنید";

function maskPhone(phone: string | null): string | null {
  if (!phone) {
    return null;
  }
  if (phone.length <= 6) {
    return phone;
  }
  return `${phone.slice(0, 4)}***${phone.slice(-2)}`;
}

function normalizeComparableName(value: string): string {
  return value
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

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
    private readonly auditLog: AuditLogService,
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
    const updated = await this.prisma.walletSetting.update({
      where: { id: SETTING_ID },
      data: {
        isEnabled: dto.isEnabled ?? current.isEnabled,
        minTopup,
        maxTopup,
        maxBalance,
        updatedBy: adminId,
      },
    });
    await this.auditLog.record({
      category: AuditLogCategory.ADMIN,
      action: "wallet.settings.update",
      summary: `به‌روزرسانی تنظیمات کیف پول (فعال: ${updated.isEnabled ? "بله" : "خیر"}، حداقل واریز: ${updated.minTopup}، حداکثر واریز: ${updated.maxTopup}، سقف موجودی: ${updated.maxBalance})`,
      actorId: adminId,
      actorRole: "ADMIN",
      targetType: "walletSetting",
      targetId: SETTING_ID,
    });
    return updated;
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
    const [wallet, settings, transactions, user] = await Promise.all([
      this.getOrCreateWallet(userId),
      this.getSettings(),
      this.prisma.walletTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: { identityVerifiedAt: true, nationalId: true },
      }),
    ]);
    const identityVerified = Boolean(
      user?.identityVerifiedAt && user?.nationalId,
    );
    return {
      wallet,
      settings,
      transactions,
      identityVerified,
      minTransfer: MIN_TRANSFER_AMOUNT,
      effectiveActive:
        settings.isEnabled && wallet.isActive && identityVerified,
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
    const user = await this.assertIdentityVerified(userId);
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
    await this.auditLog.record({
      category: AuditLogCategory.WALLET,
      action: "wallet.topup.request",
      summary: `درخواست افزایش اعتبار ${amount} تومان (مرجع ${reference})`,
      actorId: userId,
      actorLabel: user.fullName || user.phone || user.email || userId,
      targetType: "wallet",
      targetId: wallet.id,
      metadata: { amount, reference },
    });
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
    let completed: { userId: string; amount: number } | null = null;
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
        completed = { userId: pending.userId, amount: pending.amount };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (completed) {
      const info = completed as { userId: string; amount: number };
      await this.auditLog.record({
        category: AuditLogCategory.WALLET,
        action: "wallet.topup.complete",
        summary: `افزایش اعتبار ${info.amount} تومان با موفقیت انجام شد`,
        actorId: info.userId,
        actorLabel: await this.describeUser(info.userId),
        targetType: "wallet",
        targetId: info.userId,
        metadata: { amount: info.amount, transactionId },
      });
    }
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
      let created = false;
      try {
        const entry = await this.prisma.$transaction(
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
            if (!options.allowInactive) {
              const owner = await tx.user.findUnique({
                where: { id: userId },
                select: { identityVerifiedAt: true, nationalId: true },
              });
              if (!owner?.identityVerifiedAt || !owner?.nationalId) {
                throw new ForbiddenException(WALLET_IDENTITY_REQUIRED);
              }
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
            created = true;
            await tx.wallet.update({
              where: { id: wallet.id },
              data: { balance: balanceAfter, version: { increment: 1 } },
            });
            return entry;
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        if (created) {
          await this.auditLog.record({
            category: AuditLogCategory.WALLET,
            action: `wallet.${options.type.toLowerCase()}`,
            summary: `تراکنش کیف پول (${options.type}): ${signedAmount} تومان، مانده ${entry.balanceAfter} تومان${options.description ? ` — ${options.description}` : ""}`,
            actorId: userId,
            actorRole: options.createdBy ? "ADMIN" : null,
            actorLabel: await this.describeUser(userId),
            targetType: "wallet",
            targetId: entry.walletId,
            metadata: {
              type: options.type,
              amount: signedAmount,
              reference,
              createdBy: options.createdBy ?? null,
            },
          });
        }
        return entry;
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
  // Wallet-to-wallet transfer (by national ID)
  // -------------------------------------------------------------------------

  async lookupTransferRecipient(senderId: string, rawNationalId: string) {
    await this.assertIdentityVerified(senderId);
    const nationalId = normalizeNationalId(rawNationalId);
    if (!nationalId) {
      throw new BadRequestException(NATIONAL_ID_MESSAGE);
    }
    const recipient = await this.findTransferRecipient(senderId, nationalId);
    return {
      found: true,
      recipient: {
        fullName: recipient.fullName,
        nationalId: recipient.nationalId,
        phoneMasked: maskPhone(recipient.phone),
      },
    };
  }

  async transfer(senderId: string, dto: TransferWalletDto) {
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("کیف پول در حال حاضر غیرفعال است");
    }
    const sender = await this.assertIdentityVerified(senderId);
    if (!Number.isInteger(dto.amount) || dto.amount < MIN_TRANSFER_AMOUNT) {
      throw new BadRequestException(
        `حداقل مبلغ انتقال ${MIN_TRANSFER_AMOUNT.toLocaleString("fa-IR")} تومان است`,
      );
    }
    if (dto.amount > settings.maxBalance) {
      throw new BadRequestException("مبلغ انتقال از سقف مجاز بیشتر است");
    }
    const nationalId = normalizeNationalId(dto.nationalId);
    if (!nationalId) {
      throw new BadRequestException(NATIONAL_ID_MESSAGE);
    }
    const recipient = await this.findTransferRecipient(senderId, nationalId);
    if (
      dto.expectedFullName &&
      normalizeComparableName(dto.expectedFullName) !==
        normalizeComparableName(recipient.fullName)
    ) {
      throw new BadRequestException(
        "هویت دریافت‌کننده تأیید نشد؛ لطفاً دوباره بررسی کنید",
      );
    }

    const base = this.transferReferenceBase(dto.idempotencyKey);
    const outReference = `WTR-${base}-OUT`;
    const inReference = `WTR-${base}-IN`;
    await Promise.all([
      this.getOrCreateWallet(senderId),
      this.getOrCreateWallet(recipient.id),
    ]);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      let created = false;
      try {
        const result = await this.prisma.$transaction(
          async (tx) => {
            const existing = await tx.walletTransaction.findUnique({
              where: { reference: outReference },
            });
            if (existing) {
              return this.buildTransferResult(existing, recipient);
            }
            const lockOrder = [senderId, recipient.id].sort();
            const locked = new Map<
              string,
              { id: string; balance: number; isActive: boolean }
            >();
            for (const id of lockOrder) {
              locked.set(id, await this.lockWallet(tx, id));
            }
            const senderWallet = locked.get(senderId)!;
            const recipientWallet = locked.get(recipient.id)!;
            if (!senderWallet.isActive) {
              throw new ForbiddenException("کیف پول شما غیرفعال است");
            }
            if (!recipientWallet.isActive) {
              throw new ForbiddenException("کیف پول دریافت‌کننده غیرفعال است");
            }
            if (senderWallet.balance < dto.amount) {
              throw new BadRequestException("موجودی کیف پول کافی نیست");
            }
            if (recipientWallet.balance + dto.amount > settings.maxBalance) {
              throw new BadRequestException(
                "موجودی کیف پول دریافت‌کننده از سقف مجاز عبور می‌کند",
              );
            }
            const now = new Date();
            const senderBalanceAfter = senderWallet.balance - dto.amount;
            const recipientBalanceAfter =
              recipientWallet.balance + dto.amount;
            const outEntry = await tx.walletTransaction.create({
              data: {
                walletId: senderWallet.id,
                userId: senderId,
                type: WalletTransactionType.TRANSFER_OUT,
                status: WalletTransactionStatus.COMPLETED,
                amount: -dto.amount,
                balanceBefore: senderWallet.balance,
                balanceAfter: senderBalanceAfter,
                reference: outReference,
                description: `انتقال اعتبار به ${recipient.fullName} (کد ملی ${recipient.nationalId})`,
                gateway: "WALLET",
                metadata: {
                  direction: "out",
                  transferId: base,
                  counterpartUserId: recipient.id,
                  counterpartNationalId: recipient.nationalId,
                  counterpartName: recipient.fullName,
                },
                completedAt: now,
              },
            });
            created = true;
            await tx.walletTransaction.create({
              data: {
                walletId: recipientWallet.id,
                userId: recipient.id,
                type: WalletTransactionType.TRANSFER_IN,
                status: WalletTransactionStatus.COMPLETED,
                amount: dto.amount,
                balanceBefore: recipientWallet.balance,
                balanceAfter: recipientBalanceAfter,
                reference: inReference,
                description: `انتقال اعتبار از ${sender.fullName} (کد ملی ${sender.nationalId})`,
                gateway: "WALLET",
                metadata: {
                  direction: "in",
                  transferId: base,
                  counterpartUserId: senderId,
                  counterpartNationalId: sender.nationalId,
                  counterpartName: sender.fullName,
                },
                completedAt: now,
              },
            });
            await tx.wallet.update({
              where: { id: senderWallet.id },
              data: {
                balance: senderBalanceAfter,
                version: { increment: 1 },
              },
            });
            await tx.wallet.update({
              where: { id: recipientWallet.id },
              data: {
                balance: recipientBalanceAfter,
                version: { increment: 1 },
              },
            });
            return this.buildTransferResult(outEntry, recipient);
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        if (created) {
          await this.auditLog.record({
            category: AuditLogCategory.WALLET,
            action: "wallet.transfer",
            summary: `انتقال ${dto.amount} تومان از «${sender.fullName}» به «${recipient.fullName}» (کد ملی ${recipient.nationalId})`,
            actorId: senderId,
            actorLabel: sender.fullName || sender.phone || sender.email || senderId,
            targetType: "user",
            targetId: recipient.id,
            targetLabel: recipient.fullName,
            metadata: {
              amount: dto.amount,
              transferId: base,
              recipientNationalId: recipient.nationalId,
            },
          });
        }
        return result;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === "P2002") {
            const existing = await this.prisma.walletTransaction.findUnique({
              where: { reference: outReference },
            });
            if (existing) {
              return this.buildTransferResult(existing, recipient);
            }
          }
          if (error.code === "P2034" && attempt < 2) {
            continue;
          }
        }
        throw error;
      }
    }
    throw new BadRequestException("انتقال اعتبار انجام نشد؛ دوباره تلاش کنید");
  }

  private async assertIdentityVerified(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        phone: true,
        email: true,
        fullName: true,
        nationalId: true,
        identityVerifiedAt: true,
      },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    if (!user.identityVerifiedAt || !user.nationalId) {
      throw new ForbiddenException(WALLET_IDENTITY_REQUIRED);
    }
    return user;
  }

  private async findTransferRecipient(senderId: string, nationalId: string) {
    const recipient = await this.prisma.user.findFirst({
      where: { nationalId, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        phone: true,
        nationalId: true,
        identityVerifiedAt: true,
      },
    });
    if (!recipient) {
      throw new NotFoundException("کاربری با این کد ملی یافت نشد");
    }
    if (recipient.id === senderId) {
      throw new BadRequestException("انتقال به حساب خود امکان‌پذیر نیست");
    }
    if (!recipient.identityVerifiedAt) {
      throw new BadRequestException("حساب دریافت‌کننده احراز هویت نشده است");
    }
    return recipient;
  }

  private buildTransferResult(
    entry: {
      amount: number;
      balanceAfter: number;
      reference: string;
      metadata: Prisma.JsonValue | null;
    },
    recipient: {
      fullName: string;
      nationalId: string | null;
      phone: string | null;
    },
  ) {
    const metadata = entry.metadata as { transferId?: unknown } | null;
    return {
      transferId:
        typeof metadata?.transferId === "string"
          ? metadata.transferId
          : entry.reference,
      amount: Math.abs(entry.amount),
      recipient: {
        fullName: recipient.fullName,
        nationalId: recipient.nationalId,
        phoneMasked: maskPhone(recipient.phone),
      },
      senderBalanceAfter: entry.balanceAfter,
      transaction: entry,
    };
  }

  private async describeUser(userId: string): Promise<string | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { fullName: true, phone: true, email: true },
      });
      if (!user) {
        return null;
      }
      return user.fullName || user.phone || user.email || userId;
    } catch {
      return null;
    }
  }

  private transferReferenceBase(key?: string): string {
    const clean = key
      ?.replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 40)
      .toUpperCase();
    if (clean) {
      return `ID${clean}`;
    }
    return `${Date.now().toString(36).toUpperCase()}${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`;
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
    const updated = await this.prisma.wallet.update({
      where: { userId },
      data: { isActive: dto.isActive },
    });
    await this.auditLog.record({
      category: AuditLogCategory.ADMIN,
      action: "wallet.admin.status",
      summary: `${dto.isActive ? "فعال‌سازی" : "غیرفعال‌سازی"} کیف پول کاربر`,
      actorRole: "ADMIN",
      targetType: "wallet",
      targetId: updated.id,
      targetLabel: await this.describeUser(userId),
      metadata: { userId, isActive: dto.isActive },
    });
    return updated;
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
