import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  AuditLogCategory,
  Prisma,
  WalletTransactionStatus,
  WalletTransactionType,
} from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import { PaypingService } from "../payments/payping.service";
import { NotificationsService } from "../notifications/notifications.service";
import { BusinessAccessService } from "../business-access/business-access.service";
import {
  purgeUser,
  reassignUserReferences,
} from "../users/user-purge.helper";
import { WalletService } from "../wallet/wallet.service";
import { InquiryProviderService } from "./inquiry-provider.service";

const API_IR = "apiir";
const IDENTITY_SLUG = "PersonInfo";
const SHAHKAR_SLUG = "Shahkar";
const CARD_MATCH_SLUG = "CardMatch";
const CARD_IBAN_SLUG = "CardToIban";
const LICENSE_SLUG = "License";

const TYPE_ORDER: Record<string, number> = {
  IDENTITY: 0,
  SHAHKAR: 1,
  CARD: 2,
  LICENSE: 3,
};

const SUCCESS_EVENT_BY_TYPE: Record<string, string> = {
  IDENTITY: "inquiry.identity.success",
  SHAHKAR: "inquiry.shahkar.success",
  CARD: "inquiry.card.success",
  LICENSE: "inquiry.license.success",
};

const userSelect = {
  id: true,
  phone: true,
  email: true,
  nationalId: true,
  fullName: true,
  firstName: true,
  lastName: true,
  birthDate: true,
  identityVerifiedAt: true,
  licenseVerifiedAt: true,
  licenseTrackingCode: true,
  role: true,
  status: true,
} as const;

interface ExecuteOutcome {
  status: "SUCCESS" | "FAILED";
  message: string;
  result: unknown;
  errorCode?: string | null;
  mergedUserId?: string;
}

@Injectable()
export class MyInquiriesService {
  private readonly webBaseUrl: string;
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: InquiryProviderService,
    private readonly payping: PaypingService,
    private readonly notifications: NotificationsService,
    private readonly businessAccess: BusinessAccessService,
    private readonly wallet: WalletService,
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

  async getOverview(userId: string) {
    const [user, contacts, bankAccounts, pending, recent, prices, sections] =
      await Promise.all([
        this.prisma.user.findFirst({
          where: { id: userId, deletedAt: null },
          select: userSelect,
        }),
        this.prisma.verifiedContact.findMany({
          where: { userId },
          orderBy: { verifiedAt: "desc" },
        }),
        this.prisma.verifiedBankAccount.findMany({
          where: { userId },
          orderBy: { verifiedAt: "desc" },
        }),
        this.prisma.inquiryRequest.findMany({
          where: { userId, status: "PENDING" },
          orderBy: { createdAt: "asc" },
        }),
        this.prisma.inquiryRequest.findMany({
          where: { userId, status: { in: ["SUCCESS", "FAILED"] } },
          orderBy: { createdAt: "desc" },
          take: 20,
        }),
        this.getPrices(),
        this.getSections(),
      ]);
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    return {
      identityVerified: Boolean(user.identityVerifiedAt),
      licenseVerified: Boolean(user.licenseVerifiedAt),
      user,
      contacts,
      bankAccounts,
      pending,
      recent,
      prices,
      sections,
      mode: this.provider.modeLabel,
    };
  }

  async addIdentity(
    userId: string,
    input: { nationalCode: string; birthDate: string; phone?: string },
  ) {
    const user = await this.requireUser(userId);
    if (user.identityVerifiedAt) {
      throw new BadRequestException("هویت شما قبلاً تایید شده است");
    }
    // Email-registered users have no phone yet; collect one here (no OTP) so
    // Shahkar can match it against the national ID.
    const mobile = user.phone ?? input.phone ?? null;
    if (!mobile) {
      throw new BadRequestException(
        "شماره موبایل برای استعلام شاهکار الزامی است",
      );
    }
    const birthDate = input.birthDate.replace(/-/g, "/");
    const prices = await this.getPrices();
    await this.prisma.inquiryRequest.deleteMany({
      where: {
        userId,
        status: "PENDING",
        type: { in: ["IDENTITY", "SHAHKAR"] },
      },
    });
    await this.prisma.inquiryRequest.createMany({
      data: [
        {
          userId,
          type: "IDENTITY",
          provider: API_IR,
          serviceSlug: IDENTITY_SLUG,
          nationalId: input.nationalCode,
          input: {
            nationalCode: input.nationalCode,
            birthDate,
            mobile,
          } as unknown as Prisma.InputJsonValue,
          price: prices.identity,
        },
        {
          userId,
          type: "SHAHKAR",
          provider: API_IR,
          serviceSlug: SHAHKAR_SLUG,
          nationalId: input.nationalCode,
          input: {
            nationalCode: input.nationalCode,
            mobile,
          } as unknown as Prisma.InputJsonValue,
          price: prices.shahkar,
        },
      ],
    });
    return this.getOverview(userId);
  }

  async addPhone(userId: string, phone: string) {
    const user = await this.requireVerified(userId);
    const existing = await this.prisma.verifiedContact.findUnique({
      where: { userId_phone: { userId, phone } },
    });
    if (existing) {
      throw new BadRequestException("این شماره قبلاً تایید شده است");
    }
    const pending = await this.prisma.inquiryRequest.findMany({
      where: { userId, status: "PENDING", type: "SHAHKAR" },
      select: { input: true },
    });
    const duplicate = pending.some(
      (row) => (row.input as { mobile?: string }).mobile === phone,
    );
    if (duplicate) {
      throw new BadRequestException("این شماره در لیست در انتظار است");
    }
    const prices = await this.getPrices();
    await this.prisma.inquiryRequest.create({
      data: {
        userId,
        type: "SHAHKAR",
        provider: API_IR,
        serviceSlug: SHAHKAR_SLUG,
        nationalId: user.nationalId,
        input: {
          nationalCode: user.nationalId,
          mobile: phone,
        } as unknown as Prisma.InputJsonValue,
        price: prices.shahkar,
      },
    });
    return this.getOverview(userId);
  }

  async addCard(userId: string, cardNumber: string) {
    const user = await this.requireVerified(userId);
    if (!user.birthDate) {
      throw new BadRequestException("تاریخ تولد تاییدشده یافت نشد");
    }
    const existing = await this.prisma.verifiedBankAccount.findUnique({
      where: { userId_cardNumber: { userId, cardNumber } },
    });
    if (existing) {
      throw new BadRequestException("این کارت قبلاً تایید شده است");
    }
    const pending = await this.prisma.inquiryRequest.findMany({
      where: { userId, status: "PENDING", type: "CARD" },
      select: { input: true },
    });
    const duplicate = pending.some(
      (row) => (row.input as { cardNumber?: string }).cardNumber === cardNumber,
    );
    if (duplicate) {
      throw new BadRequestException("این کارت در لیست در انتظار است");
    }
    const prices = await this.getPrices();
    await this.prisma.inquiryRequest.create({
      data: {
        userId,
        type: "CARD",
        provider: API_IR,
        serviceSlug: `${CARD_MATCH_SLUG}+${CARD_IBAN_SLUG}`,
        nationalId: user.nationalId,
        input: {
          nationalCode: user.nationalId,
          birthDate: user.birthDate,
          cardNumber,
        } as unknown as Prisma.InputJsonValue,
        price: prices.card,
      },
    });
    return this.getOverview(userId);
  }

  async addLicense(userId: string, trackingCode: string) {
    const user = await this.requireVerified(userId);
    const code = trackingCode.trim();
    if (!code) {
      throw new BadRequestException("کد رهگیری مجوز الزامی است");
    }
    await this.prisma.inquiryRequest.deleteMany({
      where: { userId, status: "PENDING", type: "LICENSE" },
    });
    const prices = await this.getPrices();
    await this.prisma.inquiryRequest.create({
      data: {
        userId,
        type: "LICENSE",
        provider: API_IR,
        serviceSlug: LICENSE_SLUG,
        nationalId: user.nationalId,
        input: { trackingCode: code } as unknown as Prisma.InputJsonValue,
        price: prices.license,
      },
    });
    return this.getOverview(userId);
  }

  async removePending(userId: string, requestId: string) {
    const request = await this.prisma.inquiryRequest.findFirst({
      where: { id: requestId, userId, status: "PENDING" },
      select: { id: true },
    });
    if (!request) {
      throw new NotFoundException("درخواست در انتظار یافت نشد");
    }
    await this.prisma.inquiryRequest.delete({ where: { id: requestId } });
    return this.getOverview(userId);
  }

  async startPayment(
    userId: string,
    method: "wallet" | "gateway" = "gateway",
  ) {
    const user = await this.requireUser(userId);
    const pending = await this.prisma.inquiryRequest.findMany({
      where: { userId, status: "PENDING" },
      orderBy: { createdAt: "asc" },
    });
    if (pending.length === 0) {
      throw new BadRequestException("هیچ استعلامی در انتظار پرداخت نیست");
    }
    pending.sort(
      (a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9),
    );
    const amount = pending.reduce((sum, row) => sum + row.price, 0);

    await this.cancelPendingOrders(userId);

    const order = await this.prisma.inquiryOrder.create({
      data: {
        userId,
        amount,
        status: amount > 0 ? "PENDING" : "PAID",
        gateway: amount > 0 ? "PAYPING" : "FREE",
        reference: this.generateCode("INQ"),
        invoiceNumber: this.generateInvoiceNumber(),
        paidAt: amount > 0 ? null : new Date(),
      },
    });
    await this.prisma.inquiryRequest.updateMany({
      where: { id: { in: pending.map((row) => row.id) } },
      data: {
        orderId: order.id,
        status: amount > 0 ? "PENDING" : "PAID",
      },
    });

    if (amount <= 0) {
      const result = await this.runOrder(order.id, userId);
      await this.recordOrderPaid(order, userId, "free");
      return { mode: "free" as const, ...result };
    }

    if (method === "wallet") {
      const settings = await this.wallet.getSettings();
      if (!settings.isEnabled) {
        await this.releaseOrder(order.id);
        throw new ForbiddenException("کیف پول در حال حاضر غیرفعال است");
      }
      if (!user.identityVerifiedAt || !user.nationalId) {
        await this.releaseOrder(order.id);
        throw new ForbiddenException(
          "کیف پول پس از تایید کد ملی فعال می‌شود؛ ابتدا احراز هویت را تکمیل کنید",
        );
      }
      const wallet = await this.wallet.getOrCreateWallet(userId);
      if (!wallet.isActive) {
        await this.releaseOrder(order.id);
        throw new ForbiddenException("کیف پول شما غیرفعال است");
      }
      try {
        await this.wallet.applyEntry(userId, -amount, {
          type: WalletTransactionType.USAGE_CHARGE,
          reference: order.reference,
          description: "پرداخت استعلام‌ها",
          gateway: "WALLET",
        });
      } catch (error) {
        await this.releaseOrder(order.id);
        throw error;
      }
      await this.prisma.$transaction([
        this.prisma.inquiryOrder.update({
          where: { id: order.id },
          data: { status: "PAID", paidAt: new Date(), gateway: "WALLET" },
        }),
        this.prisma.inquiryRequest.updateMany({
          where: { orderId: order.id, status: "PENDING" },
          data: { status: "PAID" },
        }),
      ]);
      const result = await this.runOrder(order.id, userId);
      await this.recordOrderPaid(order, userId, "wallet");
      return { mode: "wallet" as const, ...result };
    }

    if (!this.payping.enabled) {
      await this.releaseOrder(order.id);
      throw new BadRequestException("درگاه پرداخت تنظیم نشده است");
    }

    const created = await this.payping.createPayment({
      amount,
      returnUrl: `${this.publicBaseUrl}/api/payments/payping/inquiry`,
      clientRefId: order.reference,
      payerIdentity: user.phone ?? user.email ?? user.id,
      payerName: user.fullName,
      description: "پرداخت استعلام‌ها",
    });
    if (!created.ok || !created.paymentUrl) {
      await this.releaseOrder(order.id);
      throw new BadRequestException(created.message);
    }
    return {
      mode: "gateway" as const,
      paymentUrl: created.paymentUrl,
      order: {
        id: order.id,
        amount: order.amount,
        status: order.status,
        invoiceNumber: order.invoiceNumber,
        reference: order.reference,
      },
    };
  }

  async handleCallback(payload: Record<string, unknown>) {
    const callback = this.payping.parseCallback(payload);
    const successUrl = `${this.webBaseUrl}/dashboard/inquiries?payment=success`;
    const failureUrl = `${this.webBaseUrl}/dashboard/inquiries?payment=failed`;
    if (callback.status !== 1 || !callback.reference) {
      if (callback.reference) {
        await this.markOrderFailed(callback.reference);
      }
      return { redirectUrl: failureUrl };
    }

    const order = await this.prisma.inquiryOrder.findUnique({
      where: { reference: callback.reference },
    });
    if (!order) {
      return { redirectUrl: failureUrl };
    }
    if (order.status === "PAID") {
      return { redirectUrl: successUrl };
    }
    if (callback.amount !== null && callback.amount !== order.amount) {
      return { redirectUrl: failureUrl };
    }
    if (!callback.paymentCode || !callback.paymentRefId) {
      return { redirectUrl: failureUrl };
    }

    const verified = await this.payping.verifyPayment({
      paymentRefId: callback.paymentRefId,
      paymentCode: callback.paymentCode,
      amount: order.amount,
    });
    if (!verified.ok) {
      return { redirectUrl: failureUrl };
    }

    const claimed = await this.prisma.inquiryOrder.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: { status: "PAID", paidAt: new Date() },
    });
    if (claimed.count === 0) {
      return { redirectUrl: successUrl };
    }
    await this.prisma.inquiryRequest.updateMany({
      where: { orderId: order.id, status: "PENDING" },
      data: { status: "PAID" },
    });
    await this.recordOrderPaid(order, order.userId, "gateway");
    const result = await this.runOrder(order.id, order.userId);
    return { redirectUrl: successUrl, mergedUserId: result.mergedUserId };
  }

  private async recordOrderPaid(
    order: { id: string; reference: string; amount: number },
    userId: string,
    method: string,
  ) {
    await this.auditLog.record({
      category: AuditLogCategory.INQUIRY,
      action: "inquiry.order.paid",
      summary: `پرداخت سفارش استعلام ${order.reference} به مبلغ ${order.amount} تومان (${method})`,
      actorId: userId,
      targetType: "inquiryOrder",
      targetId: order.id,
      targetLabel: order.reference,
      metadata: { method, amount: order.amount },
    });
  }

  private async runOrder(orderId: string, userId: string) {
    const order = await this.prisma.inquiryOrder.findUniqueOrThrow({
      where: { id: orderId },
    });
    const requests = await this.prisma.inquiryRequest.findMany({
      where: { orderId },
      orderBy: { createdAt: "asc" },
    });
    let effectiveUserId = userId;
    let mergedUserId: string | null = null;
    const results: Array<{
      id: string;
      type: string;
      status: string;
      message: string;
    }> = [];

    for (const request of requests) {
      const currentUser = await this.requireUser(effectiveUserId);
      await this.prisma.inquiryRequest.update({
        where: { id: request.id },
        data: { status: "RUNNING" },
      });
      const outcome = await this.executeOne(
        request,
        currentUser,
        effectiveUserId,
        order.id,
      );
      if (outcome.mergedUserId) {
        mergedUserId = outcome.mergedUserId;
        effectiveUserId = outcome.mergedUserId;
      }
      await this.prisma.inquiryRequest.update({
        where: { id: request.id },
        data: {
          status: outcome.status,
          result:
            outcome.result === null
              ? Prisma.JsonNull
              : (outcome.result as Prisma.InputJsonValue),
          message: outcome.message,
          errorCode: outcome.errorCode ?? null,
          executedAt: new Date(),
        },
      });
      const eventKey = SUCCESS_EVENT_BY_TYPE[request.type];
      if (outcome.status === "SUCCESS" && eventKey) {
        await this.notifications.emit(eventKey, effectiveUserId, {
          message: outcome.message,
          link: "/dashboard/inquiries",
          inquiryType: request.type,
          serviceSlug: request.serviceSlug,
        });
      }
      await this.auditLog.record({
        category: AuditLogCategory.INQUIRY,
        action: `inquiry.${request.type.toLowerCase()}.${outcome.status.toLowerCase()}`,
        summary: `استعلام ${request.type}: ${outcome.message}`,
        actorId: effectiveUserId,
        targetType: "inquiryRequest",
        targetId: request.id,
        targetLabel: request.type,
        metadata: {
          status: outcome.status,
          message: outcome.message,
          sourceUserId: userId,
          mergedUserId: outcome.mergedUserId ?? null,
        },
      });
      if (outcome.mergedUserId) {
        await this.auditLog.record({
          category: AuditLogCategory.INQUIRY,
          action: "inquiry.identity.merge",
          summary:
            "ادغام شماره جدید با حساب موجودِ همان کد ملی (بدون ساخت کاربر جدید)",
          actorId: outcome.mergedUserId,
          targetType: "user",
          targetId: outcome.mergedUserId,
          targetLabel: outcome.mergedUserId,
          metadata: {
            mergedFromUserId: userId,
            inquiryRequestId: request.id,
          },
        });
      }
      results.push({
        id: request.id,
        type: request.type,
        status: outcome.status,
        message: outcome.message,
      });
    }

    const activation = await this.businessAccess
      .activatePendingForUser(effectiveUserId)
      .catch(() => null);
    for (const item of activation?.activated ?? []) {
      await this.notifications.emit(
        "business.admin.activated",
        effectiveUserId,
        {
          message: `دسترسی ادمین شما برای کسب‌وکار «${item.businessName}» فعال شد.`,
          link: "/business",
          businessId: item.businessId,
          businessName: item.businessName,
        },
      );
    }

    const overview = await this.getOverview(effectiveUserId);
    return { order, results, overview, mergedUserId };
  }

  private async cancelPendingOrders(userId: string): Promise<void> {
    const stale = await this.prisma.inquiryOrder.findMany({
      where: { userId, status: "PENDING" },
      select: { id: true },
    });
    if (stale.length === 0) {
      return;
    }
    const ids = stale.map((row) => row.id);
    await this.prisma.$transaction([
      this.prisma.inquiryRequest.updateMany({
        where: { orderId: { in: ids } },
        data: { orderId: null },
      }),
      this.prisma.inquiryOrder.updateMany({
        where: { id: { in: ids } },
        data: { status: "FAILED" },
      }),
    ]);
  }

  private async releaseOrder(orderId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.inquiryRequest.updateMany({
        where: { orderId },
        data: { orderId: null },
      }),
      this.prisma.inquiryOrder.update({
        where: { id: orderId },
        data: { status: "FAILED" },
      }),
    ]);
  }

  private async markOrderFailed(reference: string): Promise<void> {
    const order = await this.prisma.inquiryOrder.findFirst({
      where: { reference, status: "PENDING" },
      select: { id: true },
    });
    if (!order) {
      return;
    }
    await this.releaseOrder(order.id);
  }

  listTransactions(userId: string) {
    return this.prisma.inquiryOrder.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        requests: {
          select: {
            id: true,
            type: true,
            status: true,
            price: true,
            message: true,
          },
        },
      },
    });
  }

  async getInvoice(userId: string, orderId: string) {
    const order = await this.prisma.inquiryOrder.findFirst({
      where: { id: orderId, userId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            nationalId: true,
            email: true,
          },
        },
        requests: true,
      },
    });
    if (!order) {
      throw new NotFoundException("تراکنش یافت نشد");
    }
    return order;
  }

  private async executeOne(
    request: { id: string; type: string; input: unknown },
    user: {
      id: string;
      phone: string | null;
      nationalId: string | null;
      birthDate: string | null;
      identityVerifiedAt: Date | null;
    },
    effectiveUserId: string,
    orderId: string,
  ): Promise<ExecuteOutcome> {
    if (request.type === "IDENTITY") {
      return this.executeIdentity(request, user, effectiveUserId, orderId);
    }
    if (request.type === "SHAHKAR") {
      return this.executeShahkar(request, user, effectiveUserId);
    }
    if (request.type === "CARD") {
      return this.executeCard(request, user, effectiveUserId);
    }
    if (request.type === "LICENSE") {
      return this.executeLicense(request, effectiveUserId);
    }
    return { status: "FAILED", message: "نوع استعلام پشتیبانی نمی‌شود", result: null };
  }

  private async executeIdentity(
    request: { id: string; input: unknown },
    user: { id: string; phone: string | null },
    effectiveUserId: string,
    orderId: string,
  ): Promise<ExecuteOutcome> {
    const input = request.input as {
      nationalCode: string;
      birthDate: string;
      mobile?: string;
    };
    const res = await this.provider.runIdentity(
      input.nationalCode,
      input.birthDate,
    );
    if (!res.ok) {
      return { status: "FAILED", message: res.message, result: res.raw };
    }

    const existing = await this.prisma.user.findFirst({
      where: {
        nationalId: input.nationalCode,
        NOT: { id: effectiveUserId },
        deletedAt: null,
      },
      select: { id: true, status: true },
    });
    if (existing) {
      if (existing.status === "SUSPENDED") {
        return {
          status: "FAILED",
          message: "حساب مرتبط با این کد ملی مسدود است",
          result: res.raw,
        };
      }
      const mergePhone = user.phone ?? input.mobile ?? null;
      if (!mergePhone) {
        return {
          status: "FAILED",
          message: "شماره موبایل برای افزودن به حساب یافت نشد",
          result: res.raw,
        };
      }
      await this.mergeIntoExisting({
        currentUserId: effectiveUserId,
        existingUserId: existing.id,
        phone: mergePhone,
        nationalCode: input.nationalCode,
        birthDate: input.birthDate,
        identity: res,
        orderId,
      });
      return {
        status: "SUCCESS",
        message: "استعلام هویتی موفق؛ شماره جدید به حساب قبلی شما اضافه شد",
        result: res.raw,
        mergedUserId: existing.id,
      };
    }

    await this.prisma.user.update({
      where: { id: effectiveUserId },
      data: {
        nationalId: input.nationalCode,
        birthDate: input.birthDate,
        identityVerifiedAt: new Date(),
        ...(res.firstName ? { firstName: res.firstName } : {}),
        ...(res.lastName ? { lastName: res.lastName } : {}),
        ...(res.firstName || res.lastName
          ? {
              fullName: `${res.firstName ?? ""} ${res.lastName ?? ""}`.trim(),
            }
          : {}),
      },
    });
    if (user.phone) {
      await this.prisma.userPhone.upsert({
        where: { phone: user.phone },
        update: { userId: effectiveUserId },
        create: {
          userId: effectiveUserId,
          phone: user.phone,
          isPrimary: true,
        },
      });
    }
    return { status: "SUCCESS", message: res.message, result: res.raw };
  }

  private async executeShahkar(
    request: { id: string; input: unknown },
    user: {
      phone: string | null;
      nationalId: string | null;
      identityVerifiedAt: Date | null;
    },
    effectiveUserId: string,
  ): Promise<ExecuteOutcome> {
    const input = request.input as { nationalCode: string; mobile: string };
    if (!user.identityVerifiedAt || !user.nationalId) {
      return {
        status: "FAILED",
        message: "ابتدا احراز هویت را تکمیل کنید",
        result: null,
      };
    }
    const res = await this.provider.runShahkar(
      user.nationalId,
      input.mobile,
    );
    if (!res.ok) {
      return { status: "FAILED", message: res.message, result: res.raw };
    }
    await this.prisma.verifiedContact.upsert({
      where: {
        userId_phone: { userId: effectiveUserId, phone: input.mobile },
      },
      update: { nationalId: user.nationalId, inquiryRequestId: request.id },
      create: {
        userId: effectiveUserId,
        phone: input.mobile,
        nationalId: user.nationalId,
        inquiryRequestId: request.id,
      },
    });
    await this.prisma.userPhone.upsert({
      where: { phone: input.mobile },
      update: { userId: effectiveUserId },
      create: { userId: effectiveUserId, phone: input.mobile },
    });
    // Email-registered users start without a primary phone; promote the
    // Shahkar-verified number once it is confirmed to belong to the national ID.
    if (!user.phone) {
      const taken = await this.prisma.user.findFirst({
        where: {
          phone: input.mobile,
          NOT: { id: effectiveUserId },
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!taken) {
        await this.prisma.user.update({
          where: { id: effectiveUserId },
          data: { phone: input.mobile },
        });
      }
    }
    return { status: "SUCCESS", message: res.message, result: res.raw };
  }

  private async executeCard(
    request: { id: string; input: unknown },
    user: {
      nationalId: string | null;
      birthDate: string | null;
      identityVerifiedAt: Date | null;
    },
    effectiveUserId: string,
  ): Promise<ExecuteOutcome> {
    const input = request.input as {
      nationalCode: string;
      birthDate: string;
      cardNumber: string;
    };
    if (!user.identityVerifiedAt || !user.nationalId) {
      return {
        status: "FAILED",
        message: "ابتدا احراز هویت را تکمیل کنید",
        result: null,
      };
    }
    const birthDate = user.birthDate ?? input.birthDate;
    const match = await this.provider.runCardMatch(
      user.nationalId,
      birthDate,
      input.cardNumber,
    );
    if (!match.ok) {
      return { status: "FAILED", message: match.message, result: match.raw };
    }
    const iban = await this.provider.runCardToIban(input.cardNumber);
    if (!iban.ok) {
      return {
        status: "FAILED",
        message: iban.message,
        result: { match: match.raw, iban: iban.raw },
      };
    }
    await this.prisma.verifiedBankAccount.upsert({
      where: {
        userId_cardNumber: {
          userId: effectiveUserId,
          cardNumber: input.cardNumber,
        },
      },
      update: {
        iban: iban.iban,
        bankName: iban.bankName,
        accountHolder: iban.accountHolder,
        nationalId: user.nationalId,
        inquiryRequestId: request.id,
      },
      create: {
        userId: effectiveUserId,
        cardNumber: input.cardNumber,
        iban: iban.iban,
        bankName: iban.bankName,
        accountHolder: iban.accountHolder,
        nationalId: user.nationalId,
        inquiryRequestId: request.id,
      },
    });
    return {
      status: "SUCCESS",
      message: "کارت بانکی تایید شد",
      result: { match: match.raw, iban: iban.raw },
    };
  }

  private async executeLicense(
    request: { id: string; input: unknown },
    effectiveUserId: string,
  ): Promise<ExecuteOutcome> {
    const input = request.input as { trackingCode?: string };
    const trackingCode = input.trackingCode?.trim();
    if (!trackingCode) {
      return {
        status: "FAILED",
        message: "کد رهگیری مجوز یافت نشد",
        result: null,
      };
    }
    const res = await this.provider.runLicense(trackingCode);
    if (!res.ok) {
      return { status: "FAILED", message: res.message, result: res.raw };
    }
    await this.prisma.user.update({
      where: { id: effectiveUserId },
      data: {
        licenseVerifiedAt: new Date(),
        licenseTrackingCode: trackingCode,
      },
    });
    return {
      status: "SUCCESS",
      message: "مجوز شغلی تایید شد",
      result: res.raw,
    };
  }

  private async mergeIntoExisting(input: {
    currentUserId: string;
    existingUserId: string;
    phone: string;
    nationalCode: string;
    birthDate: string;
    identity: { firstName: string | null; lastName: string | null };
    orderId: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: input.existingUserId },
        select: {
          phone: true,
          fullName: true,
          firstName: true,
          lastName: true,
          birthDate: true,
          identityVerifiedAt: true,
        },
      });
      if (!existing) {
        throw new NotFoundException("حساب مقصد یافت نشد");
      }
      await tx.userPhone.upsert({
        where: { phone: input.phone },
        update: { userId: input.existingUserId },
        create: {
          userId: input.existingUserId,
          phone: input.phone,
          isPrimary: !existing.phone,
        },
      });
      await tx.verifiedContact.upsert({
        where: {
          userId_phone: {
            userId: input.existingUserId,
            phone: input.phone,
          },
        },
        update: { nationalId: input.nationalCode },
        create: {
          userId: input.existingUserId,
          phone: input.phone,
          nationalId: input.nationalCode,
        },
      });
      const fullName =
        existing.fullName && existing.fullName !== existing.phone
          ? existing.fullName
          : `${input.identity.firstName ?? ""} ${input.identity.lastName ?? ""}`.trim() ||
            existing.fullName;
      await tx.user.update({
        where: { id: input.existingUserId },
        data: {
          phone: existing.phone ?? input.phone,
          birthDate: existing.birthDate ?? input.birthDate,
          identityVerifiedAt: existing.identityVerifiedAt ?? new Date(),
          firstName: existing.firstName ?? input.identity.firstName ?? undefined,
          lastName: existing.lastName ?? input.identity.lastName ?? undefined,
          fullName,
        },
      });
      await tx.inquiryOrder.update({
        where: { id: input.orderId },
        data: { userId: input.existingUserId },
      });
      await tx.inquiryRequest.updateMany({
        where: { orderId: input.orderId },
        data: { userId: input.existingUserId },
      });
      await this.mergeWalletBalance(
        tx,
        input.currentUserId,
        input.existingUserId,
      );
      await reassignUserReferences(
        tx,
        input.currentUserId,
        input.existingUserId,
      );
      // The temporary account must not linger: hard-delete it and everything
      // left so its unique email/phone/national ID are freed for reuse.
      await purgeUser(tx, input.currentUserId);
    });
  }

  private async mergeWalletBalance(
    tx: Prisma.TransactionClient,
    fromUserId: string,
    toUserId: string,
  ): Promise<void> {
    const source = await tx.wallet.findUnique({
      where: { userId: fromUserId },
    });
    if (!source || source.balance === 0) {
      return;
    }
    const target =
      (await tx.wallet.findUnique({ where: { userId: toUserId } })) ??
      (await tx.wallet.create({ data: { userId: toUserId } }));
    const amount = source.balance;
    const now = new Date();
    await tx.walletTransaction.create({
      data: {
        walletId: source.id,
        userId: fromUserId,
        type: WalletTransactionType.TRANSFER_OUT,
        status: WalletTransactionStatus.COMPLETED,
        amount: -amount,
        balanceBefore: amount,
        balanceAfter: 0,
        reference: `MERGE-${fromUserId}-OUT`,
        description: "انتقال موجودی کیف پول پس از ادغام حساب",
        gateway: "WALLET",
        metadata: {
          merge: true,
          direction: "out",
          counterpartUserId: toUserId,
        },
        completedAt: now,
      },
    });
    await tx.walletTransaction.create({
      data: {
        walletId: target.id,
        userId: toUserId,
        type: WalletTransactionType.TRANSFER_IN,
        status: WalletTransactionStatus.COMPLETED,
        amount,
        balanceBefore: target.balance,
        balanceAfter: target.balance + amount,
        reference: `MERGE-${fromUserId}-IN`,
        description: "انتقال موجودی کیف پول پس از ادغام حساب",
        gateway: "WALLET",
        metadata: {
          merge: true,
          direction: "in",
          counterpartUserId: fromUserId,
        },
        completedAt: now,
      },
    });
    await tx.wallet.update({
      where: { id: source.id },
      data: { balance: 0, version: { increment: 1 } },
    });
    await tx.wallet.update({
      where: { id: target.id },
      data: { balance: target.balance + amount, version: { increment: 1 } },
    });
  }

  private async getPrices() {
    const services = await this.prisma.inquiryService.findMany({
      where: {
        provider: { slug: API_IR },
        slug: {
          in: [
            IDENTITY_SLUG,
            SHAHKAR_SLUG,
            CARD_MATCH_SLUG,
            CARD_IBAN_SLUG,
            LICENSE_SLUG,
          ],
        },
      },
      select: { slug: true, price: true },
    });
    const map = new Map(services.map((row) => [row.slug, row.price]));
    return {
      identity: map.get(IDENTITY_SLUG) ?? 0,
      shahkar: map.get(SHAHKAR_SLUG) ?? 0,
      card: (map.get(CARD_MATCH_SLUG) ?? 0) + (map.get(CARD_IBAN_SLUG) ?? 0),
      license: map.get(LICENSE_SLUG) ?? 0,
    };
  }

  private async getSections() {
    const [rows, services] = await Promise.all([
      this.prisma.inquirySectionService.findMany({
        orderBy: [{ sectionKey: "asc" }, { sortOrder: "asc" }],
      }),
      this.prisma.inquiryService.findMany({
        where: { provider: { slug: API_IR } },
        select: { slug: true, name: true },
      }),
    ]);
    const names = new Map(services.map((service) => [service.slug, service.name]));
    const sectionNames: Record<string, string> = {
      identity: "استعلام هویتی",
      phone: "شماره‌های تماس تاییدشده",
      card: "کارت‌های بانکی تاییدشده",
      license: "اعتبار مجوز شغلی",
    };
    const map = new Map<
      string,
      Array<{ slug: string; name: string }>
    >();
    for (const row of rows) {
      const list = map.get(row.sectionKey) ?? [];
      list.push({
        slug: row.serviceSlug,
        name: names.get(row.serviceSlug) ?? row.serviceSlug,
      });
      map.set(row.sectionKey, list);
    }
    return Object.entries(sectionNames).map(([key, name]) => ({
      key,
      name,
      services: map.get(key) ?? [],
    }));
  }

  private async requireUser(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: userSelect,
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    return user;
  }

  private async requireVerified(userId: string) {
    const user = await this.requireUser(userId);
    if (!user.identityVerifiedAt || !user.nationalId) {
      throw new BadRequestException(
        "لطفاً ابتدا احراز هویت را تکمیل نمایید",
      );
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
    return `INQ-${year ?? "1400"}-${serial}`;
  }
}
