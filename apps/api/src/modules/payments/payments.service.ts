import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import { PaymentStatus } from "../../generated/prisma/client";
import { BusinessAccessService } from "../business-access/business-access.service";
import {
  computeBoostExpiresAt,
  computeTopAdSchedule,
  isLadderSlug,
  isScheduledBoostSlug,
} from "../boosts/boost-ranking";
import { PaypingService } from "./payping.service";

const TUITION_SLUG = "tuition";
const DAY_MS = 24 * 60 * 60 * 1000;

const paymentSelect = {
  id: true,
  kind: true,
  packageId: true,
  packageName: true,
  packageSlug: true,
  durationDays: true,
  amount: true,
  status: true,
  gateway: true,
  reference: true,
  invoiceNumber: true,
  paidAt: true,
  createdAt: true,
  business: { select: { id: true, name: true, slug: true } },
} as const;

export interface CallbackResult {
  redirectUrl: string;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly webBaseUrl: string;
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PaypingService,
    private readonly access: BusinessAccessService,
    config: ConfigService,
  ) {
    this.webBaseUrl = (
      config.get<string>("payping.webBaseUrl") ?? "https://shomalicard.ir"
    ).replace(/\/+$/, "");
    this.publicBaseUrl = (
      config.get<string>("payping.publicBaseUrl") ?? this.webBaseUrl
    ).replace(/\/+$/, "");
  }

  async createManagementPurchase(
    userId: string,
    businessId: string,
    slug: string,
  ) {
    await this.access.resolve(
      userId,
      businessId,
      slug === TUITION_SLUG ? "TUITION_MANAGE" : "SUBSCRIPTION_MANAGE",
    );

    const pkg = await this.prisma.managementPackage.findFirst({
      where: { slug, isActive: true },
    });
    if (!pkg) {
      throw new NotFoundException("بسته مدیریت یافت نشد");
    }

    const user = await this.requireUser(userId);
    const payment = await this.prisma.payment.create({
      data: {
        userId,
        businessId,
        kind: "MANAGEMENT",
        packageId: pkg.id,
        packageName: pkg.name,
        packageSlug: pkg.slug,
        durationDays: pkg.durationDays,
        amount: pkg.price,
        status: PaymentStatus.PENDING,
        gateway: pkg.price > 0 ? "PAYPING" : "FREE",
        reference: this.generateCode("TRX"),
        invoiceNumber: this.generateInvoiceNumber(),
      },
      select: paymentSelect,
    });

    if (pkg.price <= 0) {
      await this.fulfillPayment(payment.id);
      const [updated, subscription] = await Promise.all([
        this.prisma.payment.findUniqueOrThrow({
          where: { id: payment.id },
          select: paymentSelect,
        }),
        this.prisma.businessPackageSubscription.findFirst({
          where: { businessId, packageId: pkg.id },
        }),
      ]);
      return {
        mode: "free" as const,
        paymentUrl: null,
        payment: updated,
        subscription,
        package: pkg,
      };
    }

    const created = await this.payping.createPayment({
      amount: payment.amount,
      returnUrl: `${this.publicBaseUrl}/api/payments/payping/package`,
      clientRefId: payment.reference,
      payerIdentity: user.phone ?? user.email ?? user.id,
      payerName: user.fullName,
      description: `خرید ${pkg.name}`,
    });
    if (!created.ok || !created.paymentUrl) {
      await this.markPaymentFailed(payment.reference);
      throw new BadRequestException(created.message);
    }
    return {
      mode: "gateway" as const,
      paymentUrl: created.paymentUrl,
      payment,
    };
  }

  listMine(userId: string) {
    return this.prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: paymentSelect,
    });
  }

  async listForBusiness(userId: string, businessId: string) {
    await this.access.resolve(userId, businessId);
    return this.prisma.payment.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: paymentSelect,
    });
  }

  async getInvoice(userId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, userId },
      select: {
        ...paymentSelect,
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            nationalId: true,
            email: true,
          },
        },
      },
    });
    if (!payment) {
      throw new NotFoundException("تراکنش یافت نشد");
    }
    return payment;
  }

  async handleCallback(
    payload: Record<string, unknown>,
  ): Promise<CallbackResult> {
    const callback = this.payping.parseCallback(payload);
    if (callback.status !== 1 || !callback.reference) {
      let failedPayment: {
        kind: string;
        businessId: string | null;
        packageSlug: string | null;
      } | null = null;
      if (callback.reference) {
        failedPayment = await this.prisma.payment.findUnique({
          where: { reference: callback.reference },
          select: { kind: true, businessId: true, packageSlug: true },
        });
        await this.markPaymentFailed(callback.reference);
      }
      return { redirectUrl: this.failureUrl(failedPayment ?? undefined) };
    }

    const payment = await this.prisma.payment.findUnique({
      where: { reference: callback.reference },
    });
    if (!payment) {
      this.logger.warn(
        `Payping callback for unknown payment ${callback.reference}`,
      );
      return { redirectUrl: this.failureUrl() };
    }

    const successUrl = this.successUrl(payment);
    if (payment.status === PaymentStatus.PAID) {
      return { redirectUrl: successUrl };
    }
    if (callback.amount !== null && callback.amount !== payment.amount) {
      this.logger.warn(
        `Payping amount mismatch for ${payment.reference}: expected ${payment.amount}, got ${callback.amount}`,
      );
      return { redirectUrl: this.failureUrl(payment) };
    }
    if (!callback.paymentCode || !callback.paymentRefId) {
      this.logger.warn(
        `Payping callback missing ids for ${payment.reference}`,
      );
      return { redirectUrl: this.failureUrl(payment) };
    }

    const verified = await this.payping.verifyPayment({
      paymentRefId: callback.paymentRefId,
      paymentCode: callback.paymentCode,
      amount: payment.amount,
    });
    if (!verified.ok) {
      return { redirectUrl: this.failureUrl(payment) };
    }

    await this.fulfillPayment(payment.id);
    return { redirectUrl: successUrl };
  }

  /**
   * Marks a payment PAID and activates the purchased package. Safe to call
   * multiple times: only the first call to claim a PENDING payment applies the
   * side effects.
   */
  async fulfillPayment(paymentId: string): Promise<void> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    });
    if (!payment) {
      throw new NotFoundException("تراکنش یافت نشد");
    }
    if (payment.status === PaymentStatus.PAID) {
      return;
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.PAID, paidAt: now },
      });
      if (claimed.count === 0) {
        return;
      }
      if (payment.kind === "BOOST") {
        if (!payment.businessId) {
          throw new BadRequestException("کسب‌وکار مرتبط با پرداخت یافت نشد");
        }
        const boostPackage = await tx.boostPackage.findUnique({
          where: { id: payment.packageId },
          select: { isOneTime: true, slug: true, maxSlots: true },
        });
        const slug = boostPackage?.slug ?? payment.packageSlug;
        if (slug && isScheduledBoostSlug(slug)) {
          const existingTopAds = await tx.businessBoost.findMany({
            where: {
              status: { in: ["ACTIVE", "SCHEDULED"] },
              package: { slug },
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            select: { startedAt: true, expiresAt: true },
          });
          const schedule = computeTopAdSchedule({
            now,
            durationDays: payment.durationDays,
            maxSlots: boostPackage?.maxSlots ?? 1,
            existing: existingTopAds,
          });
          await tx.businessBoost.create({
            data: {
              businessId: payment.businessId,
              packageId: payment.packageId,
              userId: payment.userId,
              status: schedule.queued ? "SCHEDULED" : "ACTIVE",
              paymentMethod: "GATEWAY",
              amount: payment.amount,
              startedAt: schedule.startsAt,
              expiresAt: schedule.expiresAt,
            },
          });
          return;
        }
        const isOneTime = isLadderSlug(slug)
          ? true
          : (boostPackage?.isOneTime ?? false);
        const existingBoost = await tx.businessBoost.findFirst({
          where: {
            businessId: payment.businessId,
            packageId: payment.packageId,
            status: "ACTIVE",
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          orderBy: { expiresAt: "desc" },
          select: { expiresAt: true },
        });
        const expiresAt = computeBoostExpiresAt(
          existingBoost?.expiresAt ?? null,
          payment.durationDays,
          now,
          isOneTime,
        );
        await tx.businessBoost.updateMany({
          where: {
            businessId: payment.businessId,
            packageId: payment.packageId,
            status: "ACTIVE",
          },
          data: { status: "EXPIRED" },
        });
        await tx.businessBoost.create({
          data: {
            businessId: payment.businessId,
            packageId: payment.packageId,
            userId: payment.userId,
            status: "ACTIVE",
            paymentMethod: "GATEWAY",
            amount: payment.amount,
            startedAt: now,
            expiresAt,
          },
        });
        return;
      }
      if (payment.kind === "BANNER_AD") {
        if (!payment.packageId) {
          throw new BadRequestException("بنر تبلیغاتی مرتبط با پرداخت یافت نشد");
        }
        const bannerAd = await tx.bannerAd.findUnique({
          where: { id: payment.packageId },
          select: { id: true, status: true },
        });
        if (!bannerAd) {
          throw new BadRequestException("بنر تبلیغاتی مرتبط با پرداخت یافت نشد");
        }
        if (bannerAd.status === "DRAFT") {
          await tx.bannerAd.update({
            where: { id: bannerAd.id },
            data: {
              status: "PAID",
              paymentMethod: "GATEWAY",
              paymentReference: payment.reference,
              paidAt: now,
            },
          });
        }
        return;
      }
      if (payment.kind !== "MANAGEMENT") {
        return;
      }
      if (!payment.businessId) {
        throw new BadRequestException("کسب‌وکار مرتبط با پرداخت یافت نشد");
      }
      const expiresAt = new Date(
        now.getTime() + payment.durationDays * DAY_MS,
      );
      await tx.businessPackageSubscription.upsert({
        where: {
          businessId_packageId: {
            businessId: payment.businessId,
            packageId: payment.packageId,
          },
        },
        update: { status: "ACTIVE", startedAt: now, expiresAt },
        create: {
          businessId: payment.businessId,
          packageId: payment.packageId,
          status: "ACTIVE",
          startedAt: now,
          expiresAt,
        },
      });
      if (payment.packageSlug === TUITION_SLUG) {
        await tx.tuitionSetting.upsert({
          where: { businessId: payment.businessId },
          update: {},
          create: { businessId: payment.businessId },
        });
      }
    });
  }

  private async markPaymentFailed(reference: string): Promise<void> {
    await this.prisma.payment.updateMany({
      where: { reference, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.FAILED },
    });
  }

  private successUrl(payment: {
    kind: string;
    businessId: string | null;
    packageSlug?: string | null;
  }): string {
    if (payment.kind === "BOOST" && payment.businessId) {
      const tab = payment.packageSlug
        ? `&tab=${encodeURIComponent(payment.packageSlug)}`
        : "";
      return `${this.webBaseUrl}/business/${payment.businessId}/boosts?payment=success${tab}`;
    }
    if (payment.kind === "BANNER_AD" && payment.businessId) {
      return `${this.webBaseUrl}/business/${payment.businessId}/boosts?tab=banner-ads&payment=success`;
    }
    if (payment.kind === "MANAGEMENT" && payment.businessId) {
      return `${this.webBaseUrl}/business/${payment.businessId}/packages?payment=success`;
    }
    return `${this.webBaseUrl}/dashboard/transactions?payment=success`;
  }

  private failureUrl(payment?: {
    kind: string;
    businessId: string | null;
    packageSlug?: string | null;
  }): string {
    if (payment?.kind === "BOOST" && payment.businessId) {
      const tab = payment.packageSlug
        ? `&tab=${encodeURIComponent(payment.packageSlug)}`
        : "";
      return `${this.webBaseUrl}/business/${payment.businessId}/boosts?payment=failed${tab}`;
    }
    if (payment?.kind === "BANNER_AD" && payment.businessId) {
      return `${this.webBaseUrl}/business/${payment.businessId}/boosts?tab=banner-ads&payment=failed`;
    }
    if (payment?.kind === "MANAGEMENT" && payment.businessId) {
      return `${this.webBaseUrl}/business/${payment.businessId}/packages?payment=failed`;
    }
    return `${this.webBaseUrl}/dashboard/transactions?payment=failed`;
  }

  private async requireUser(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, phone: true, email: true, fullName: true },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    return user;
  }

  private generateCode(prefix: string): string {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
  }

  private generateInvoiceNumber(): string {
    const year = new Intl.DateTimeFormat("en-US-u-ca-persian", {
      year: "numeric",
    })
      .formatToParts(new Date())
      .find((part) => part.type === "year")?.value;
    const serial = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
      .toUpperCase()
      .slice(-8);
    return `INV-${year ?? "1400"}-${serial}`;
  }
}
