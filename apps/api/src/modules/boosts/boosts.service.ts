import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  PaymentStatus,
  Prisma,
  WalletTransactionType,
} from "../../generated/prisma/client";
import { PaypingService } from "../payments/payping.service";
import { WalletService } from "../wallet/wallet.service";
import {
  BOOST_SLUGS,
  computeBoostReport,
  computeBoostExpiresAt,
  computeTopAdSchedule,
  isLadderSlug,
  isScheduledBoostSlug,
  remainingDays,
  type BoostReport,
} from "./boost-ranking";
import type {
  BoostPaymentMethod,
  UpdateBoostPackageDto,
} from "./dto/boost.dto";

const boostSelect = {
  id: true,
  status: true,
  paymentMethod: true,
  amount: true,
  startedAt: true,
  expiresAt: true,
  createdAt: true,
  package: {
    select: {
      id: true,
      slug: true,
      name: true,
      price: true,
      durationDays: true,
      isOneTime: true,
      maxSlots: true,
      insertEvery: true,
      rules: true,
    },
  },
} as const;

const DEFAULT_BOOSTS = [
  {
    slug: BOOST_SLUGS.LADDER,
    name: "نردبان",
    description:
      "کسب‌وکار شما در صدر لیست کسب‌وکارها و کارت ویزیت‌ها (حالت جدیدترین) نمایش داده می‌شود.",
    durationDays: 30,
    isOneTime: true,
    maxSlots: 0,
    insertEvery: 0,
    sortOrder: 0,
    features: [
      "نمایش در رتبه اول لیست کسب‌وکارها",
      "نمایش در رتبه اول کارت ویزیت‌ها",
      "نشان ویژه روی کارت کسب‌وکار",
    ],
    rules: [
      "این بسته فقط به‌صورت «یک‌بار» ارائه می‌شود و تاریخ انقضای روزانه ندارد.",
      "کسب‌وکار شما در صدر لیست کسب‌وکارها و کارت ویزیت‌ها نمایش داده می‌شود.",
      "هر خرید یک ارتقای جدید ثبت می‌کند.",
    ],
  },
  {
    slug: BOOST_SLUGS.TARGETED_LADDER,
    name: "نردبان هدفمند",
    description:
      "کسب‌وکار شما فقط در فیلتر همان شهر و دسته‌بندی، در صدر لیست نمایش داده می‌شود.",
    durationDays: 30,
    isOneTime: true,
    maxSlots: 0,
    insertEvery: 0,
    sortOrder: 1,
    features: [
      "نمایش در رتبه اول فیلتر شهر و دسته‌بندی",
      "نشان ویژه روی کارت کسب‌وکار",
    ],
    rules: [
      "این بسته فقط به‌صورت «یک‌بار» ارائه می‌شود و تاریخ انقضای روزانه ندارد.",
      "کسب‌وکار شما فقط زمانی در صدر نمایش داده می‌شود که فیلتر شهر و دسته‌بندی با کسب‌وکار یکی باشد.",
      "هر خرید یک ارتقای جدید ثبت می‌کند.",
    ],
  },
  {
    slug: BOOST_SLUGS.TOP_AD,
    name: "تبلیغات",
    description:
      "کارت کسب‌وکار شما با عنوان «تبلیغات» در صدر همه لیست‌ها نمایش داده می‌شود.",
    durationDays: 7,
    isOneTime: false,
    maxSlots: 2,
    insertEvery: 0,
    sortOrder: 2,
    features: [
      "نمایش در صدر همه لیست‌ها با عنوان تبلیغات",
      "آیکون اختصاصی تبلیغات",
      "نمایش هم‌زمان محدود طبق تنظیم ادمین",
    ],
    rules: [
      "مدت اعتبار تبلیغ توسط ادمین تعیین می‌شود.",
      "حداکثر تعداد کارت تبلیغاتی هم‌زمان در صدر لیست توسط ادمین تعیین می‌شود.",
      "در صورت پر بودن ظرفیت، زمان فعال‌سازی به شما نمایش داده می‌شود و پس از تأیید، پرداخت انجام می‌شود.",
      "نمایش تبلیغ در تاریخ تعیین‌شده به‌صورت خودکار فعال می‌شود.",
    ],
  },
  {
    slug: BOOST_SLUGS.IN_LIST_AD,
    name: "تبلیغات در لیست",
    description:
      "کارت کسب‌وکار شما در میان لیست کسب‌وکارها و بعد از تعداد مشخصی کارت عادی نمایش داده می‌شود.",
    durationDays: 7,
    isOneTime: false,
    maxSlots: 0,
    insertEvery: 5,
    sortOrder: 3,
    features: [
      "نمایش درون لیست کسب‌وکارها",
      "آیکون اختصاصی تبلیغات در لیست",
      "نمایش تصادفی در هر بار بارگذاری صفحه",
    ],
    rules: [
      "مدت اعتبار تبلیغ توسط ادمین تعیین می‌شود.",
      "کارت شما بعد از تعداد مشخصی کارت عادی (تعیین‌شده توسط ادمین) نمایش داده می‌شود.",
      "ترتیب نمایش کارت‌های تبلیغاتی در هر بار بارگذاری صفحه تصادفی است.",
    ],
  },
  {
    slug: BOOST_SLUGS.FEATURED,
    name: "ویژه‌ها",
    description:
      "کسب‌وکار شما فقط در کادر «ویژه‌ها» در صفحه اصلی نمایش داده می‌شود.",
    durationDays: 7,
    isOneTime: false,
    maxSlots: 6,
    insertEvery: 0,
    sortOrder: 4,
    features: [
      "نمایش در کادر ویژه‌ها در صفحه اصلی",
      "نمایش هم‌زمان محدود طبق تنظیم ادمین",
      "مشخص بودن زمان انتشار و پایان نمایش قبل از پرداخت",
    ],
    rules: [
      "تعداد جایگاه‌های هم‌زمان و مدت نمایش توسط ادمین تعیین می‌شود.",
      "در صورت پر بودن ظرفیت، زمان انتشار و پایان نمایش قبل از پرداخت به شما نمایش داده می‌شود.",
      "کسب‌وکار ویژه فقط در کادر «ویژه‌ها» به‌عنوان جایگاه ویژه نمایش داده می‌شود.",
    ],
  },
];

@Injectable()
export class BoostsService implements OnModuleInit {
  private readonly webBaseUrl: string;
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly payping: PaypingService,
    private readonly wallet: WalletService,
    config: ConfigService,
  ) {
    this.webBaseUrl = (
      config.get<string>("payping.webBaseUrl") ?? "https://shomalicard.ir"
    ).replace(/\/+$/, "");
    this.publicBaseUrl = (
      config.get<string>("payping.publicBaseUrl") ?? this.webBaseUrl
    ).replace(/\/+$/, "");
  }

  async onModuleInit() {
    await this.ensureDefaultPackages();
    await this.migrateLadderToOnetime();
    await this.ensureLadderAnnouncement();
  }

  private async ensureDefaultPackages() {
    for (const pack of DEFAULT_BOOSTS) {
      const existing = await this.prisma.boostPackage
        .findUnique({
          where: { slug: pack.slug },
          select: { id: true, rules: true },
        })
        .catch(() => null);
      if (!existing) {
        await this.prisma.boostPackage
          .create({
            data: {
              slug: pack.slug,
              name: pack.name,
              description: pack.description,
              price: 0,
              durationDays: pack.durationDays,
              isOneTime: pack.isOneTime,
              maxSlots: pack.maxSlots,
              insertEvery: pack.insertEvery,
              sortOrder: pack.sortOrder,
              features: pack.features,
              rules: pack.rules,
            },
          })
          .catch(() => undefined);
        continue;
      }
      const data: Prisma.BoostPackageUpdateInput = {};
      if (isLadderSlug(pack.slug)) {
        data.isOneTime = true;
      }
      if (pack.slug === BOOST_SLUGS.FEATURED) {
        data.isOneTime = false;
      }
      if (existing.rules === null) {
        data.rules = pack.rules;
      }
      if (Object.keys(data).length > 0) {
        await this.prisma.boostPackage
          .update({ where: { id: existing.id }, data })
          .catch(() => undefined);
      }
    }
  }

  /**
   * Ladder and targeted-ladder are one-time only now. Convert any active
   * duration-based purchases so existing users keep their visibility without
   * an expiry date.
   */
  private async migrateLadderToOnetime() {
    const packages = await this.prisma.boostPackage
      .findMany({
        where: {
          slug: { in: [BOOST_SLUGS.LADDER, BOOST_SLUGS.TARGETED_LADDER] },
        },
        select: { id: true },
      })
      .catch(() => []);
    const packageIds = packages.map((pack) => pack.id);
    if (packageIds.length === 0) {
      return;
    }
    await this.prisma.boostPackage
      .updateMany({
        where: { id: { in: packageIds } },
        data: { isOneTime: true },
      })
      .catch(() => undefined);
    await this.prisma.businessBoost
      .updateMany({
        where: {
          packageId: { in: packageIds },
          status: "ACTIVE",
          expiresAt: { not: null },
        },
        data: { expiresAt: null },
      })
      .catch(() => undefined);
  }

  /** Creates the one-day site-wide notice once (never resets after expiry). */
  private async ensureLadderAnnouncement() {
    const existing = await this.prisma.siteAnnouncement
      .findFirst({ select: { id: true } })
      .catch(() => null);
    if (existing) {
      return;
    }
    const now = new Date();
    await this.prisma.siteAnnouncement
      .create({
        data: {
          id: "ladder-onetime-notice",
          message:
            "بسته‌های نردبان و نردبان هدفمند از این پس فقط به‌صورت «یک‌بار» ارائه می‌شوند. بسته‌های فعال شما به حالت یک‌بار تبدیل شد.",
          link: "/business",
          isActive: true,
          startsAt: now,
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        },
      })
      .catch(() => undefined);
  }

  async listPackages() {
    await this.ensureDefaultPackages();
    const packages = await this.prisma.boostPackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return packages.map((pack) => ({
      ...pack,
      features: this.featureList(pack.features),
      rules: this.featureList(pack.rules),
    }));
  }

  async listForBusiness(ownerId: string, businessId: string) {
    await this.assertOwnership(ownerId, businessId);
    const [packages, boosts] = await Promise.all([
      this.listPackages(),
      this.prisma.businessBoost.findMany({
        where: { businessId },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: boostSelect,
      }),
    ]);
    const now = new Date();
    const reports = await this.computeReports(businessId, boosts, now);
    const activeBoosts = boosts
      .filter(
        (boost) => {
          if (boost.status === "SCHEDULED") {
            return !boost.expiresAt || boost.expiresAt > now;
          }
          return (
            boost.status === "ACTIVE" &&
            boost.startedAt <= now &&
            (!boost.expiresAt || boost.expiresAt > now)
          );
        },
      )
      .map((boost) => ({
        ...boost,
        remainingDays: remainingDays(boost.expiresAt, now),
        report: reports.get(boost.id) ?? null,
      }));
    const history = boosts.map((boost) => ({
      ...boost,
      remainingDays: remainingDays(boost.expiresAt, now),
      report: reports.get(boost.id) ?? null,
    }));
    return { packages, activeBoosts, history };
  }

  private async computeReports(
    businessId: string,
    boosts: Array<{
      id: string;
      startedAt: Date;
      expiresAt: Date | null;
    }>,
    now: Date,
  ): Promise<Map<string, BoostReport>> {
    const map = new Map<string, BoostReport>();
    if (boosts.length === 0) {
      return map;
    }
    const DAY_MS = 24 * 60 * 60 * 1000;
    const earliestBaselineMs = Math.min(
      ...boosts.map((boost) => {
        const startMs = boost.startedAt.getTime();
        const endMs = boost.expiresAt
          ? Math.min(boost.expiresAt.getTime(), now.getTime())
          : now.getTime();
        const durationMs = Math.max(endMs - startMs, DAY_MS);
        return startMs - durationMs;
      }),
    );
    const earliestBaseline = new Date(earliestBaselineMs);
    const [views, clicks] = await Promise.all([
      this.prisma.businessView.findMany({
        where: { businessId, createdAt: { gte: earliestBaseline } },
        select: { boostId: true, createdAt: true },
      }),
      this.prisma.businessClick.findMany({
        where: { businessId, createdAt: { gte: earliestBaseline } },
        select: { boostId: true, createdAt: true },
      }),
    ]);
    for (const boost of boosts) {
      map.set(boost.id, computeBoostReport(boost, views, clicks, now));
    }
    return map;
  }

  async purchase(
    userId: string,
    businessId: string,
    slug: string,
    method: BoostPaymentMethod = "gateway",
    confirmSchedule = false,
  ) {
    await this.assertOwnership(userId, businessId);
    const pack = await this.prisma.boostPackage.findFirst({
      where: { slug, isActive: true },
    });
    if (!pack) {
      throw new NotFoundException("بسته افزایش بازدید یافت نشد");
    }

    if (isScheduledBoostSlug(pack.slug)) {
      const schedule = await this.quoteScheduledBoost(
        pack,
        pack.slug,
        new Date(),
      );
      if (schedule.queued && !confirmSchedule) {
        return {
          mode: "confirmation" as const,
          paymentUrl: null,
          requiresConfirmation: true,
          scheduledStartAt: schedule.startsAt,
          scheduledEndAt: schedule.expiresAt,
          message:
            pack.slug === BOOST_SLUGS.FEATURED
              ? "ظرفیت نمایش هم‌زمان ویژه‌ها تکمیل است. با تأیید، کسب‌وکار شما از زمان اعلام‌شده در کادر ویژه‌ها منتشر می‌شود و در تاریخ پایان نمایش منقضی می‌شود."
              : "ظرفیت نمایش هم‌زمان تبلیغات تکمیل است. با تأیید، تبلیغ شما از زمان اعلام‌شده به‌صورت خودکار فعال می‌شود.",
        };
      }
    }

    if (pack.price <= 0) {
      const boost = await this.activateBoost({
        businessId,
        packageId: pack.id,
        userId,
        paymentMethod: "FREE",
        amount: 0,
        durationDays: pack.durationDays,
        isOneTime: isLadderSlug(pack.slug) ? true : pack.isOneTime,
        slug: pack.slug,
        maxSlots: pack.maxSlots,
      });
      return { mode: "free" as const, paymentUrl: null, boost };
    }

    if (method === "wallet") {
      return this.purchaseWithWallet(userId, businessId, pack);
    }

    return this.purchaseWithGateway(userId, businessId, pack);
  }

  async quote(userId: string, businessId: string, slug: string) {
    await this.assertOwnership(userId, businessId);
    const pack = await this.prisma.boostPackage.findFirst({
      where: { slug, isActive: true },
    });
    if (!pack) {
      throw new NotFoundException("بسته افزایش بازدید یافت نشد");
    }
    if (!isScheduledBoostSlug(pack.slug)) {
      return {
        requiresConfirmation: false,
        queued: false,
        scheduledStartAt: null,
        scheduledEndAt: null,
        maxSlots: null,
        activeSlots: null,
      };
    }
    const schedule = await this.quoteScheduledBoost(
      pack,
      pack.slug,
      new Date(),
    );
    return {
      requiresConfirmation: schedule.queued,
      queued: schedule.queued,
      scheduledStartAt: schedule.startsAt,
      scheduledEndAt: schedule.expiresAt,
      maxSlots: schedule.maxSlots,
      activeSlots: schedule.activeSlots,
    };
  }

  private async purchaseWithWallet(
    userId: string,
    businessId: string,
    pack: {
      id: string;
      slug: string;
      name: string;
      price: number;
      durationDays: number;
      isOneTime: boolean;
      maxSlots: number;
    },
  ) {
    const settings = await this.wallet.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("کیف پول در حال حاضر غیرفعال است");
    }
    const wallet = await this.wallet.getOrCreateWallet(userId);
    if (!wallet.isActive) {
      throw new ForbiddenException("کیف پول شما غیرفعال است");
    }

    await this.wallet.applyEntry(userId, -pack.price, {
      type: WalletTransactionType.USAGE_CHARGE,
      reference: this.generateCode("BST"),
      description: `خرید ${pack.name}`,
      gateway: "WALLET",
    });

    const boost = await this.activateBoost({
      businessId,
      packageId: pack.id,
      userId,
      paymentMethod: "WALLET",
      amount: pack.price,
      durationDays: pack.durationDays,
      isOneTime: isLadderSlug(pack.slug) ? true : pack.isOneTime,
      slug: pack.slug,
      maxSlots: pack.maxSlots,
    });
    return { mode: "wallet" as const, paymentUrl: null, boost };
  }

  private async purchaseWithGateway(
    userId: string,
    businessId: string,
    pack: {
      id: string;
      slug: string;
      name: string;
      price: number;
      durationDays: number;
      isOneTime: boolean;
      maxSlots: number;
    },
  ) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, phone: true, email: true, fullName: true },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        businessId,
        kind: "BOOST",
        packageId: pack.id,
        packageName: pack.name,
        packageSlug: pack.slug,
        durationDays: pack.durationDays,
        planCode: "boost",
        amount: pack.price,
        status: PaymentStatus.PENDING,
        gateway: "PAYPING",
        reference: this.generateCode("BST"),
        invoiceNumber: this.generateInvoiceNumber(),
      },
      select: {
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
      },
    });

    const created = await this.payping.createPayment({
      amount: payment.amount,
      returnUrl: `${this.publicBaseUrl}/api/payments/payping/package`,
      clientRefId: payment.reference,
      payerIdentity: user.phone ?? user.email ?? user.id,
      payerName: user.fullName,
      description: `خرید ${pack.name}`,
    });
    if (!created.ok || !created.paymentUrl) {
      await this.prisma.payment.updateMany({
        where: { reference: payment.reference, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.FAILED },
      });
      throw new BadRequestException(created.message);
    }
    return {
      mode: "gateway" as const,
      paymentUrl: created.paymentUrl,
      payment,
    };
  }

  private async activateBoost(input: {
    businessId: string;
    packageId: string;
    userId: string;
    paymentMethod: string;
    amount: number;
    durationDays: number;
    isOneTime: boolean;
    slug: string;
    maxSlots: number;
  }) {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      if (isScheduledBoostSlug(input.slug)) {
        const existing = await tx.businessBoost.findMany({
          where: {
            status: { in: ["ACTIVE", "SCHEDULED"] },
            package: { slug: input.slug },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { startedAt: true, expiresAt: true },
        });
        const schedule = computeTopAdSchedule({
          now,
          durationDays: input.durationDays,
          maxSlots: input.maxSlots,
          existing,
        });
        return tx.businessBoost.create({
          data: {
            businessId: input.businessId,
            packageId: input.packageId,
            userId: input.userId,
            status: schedule.queued ? "SCHEDULED" : "ACTIVE",
            paymentMethod: input.paymentMethod,
            amount: input.amount,
            startedAt: schedule.startsAt,
            expiresAt: schedule.expiresAt,
          },
          select: boostSelect,
        });
      }

      const existing = await tx.businessBoost.findFirst({
        where: {
          businessId: input.businessId,
          packageId: input.packageId,
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: { expiresAt: "desc" },
        select: { expiresAt: true },
      });
      const expiresAt = computeBoostExpiresAt(
        existing?.expiresAt ?? null,
        input.durationDays,
        now,
        input.isOneTime,
      );
      await tx.businessBoost.updateMany({
        where: {
          businessId: input.businessId,
          packageId: input.packageId,
          status: "ACTIVE",
        },
        data: { status: "EXPIRED" },
      });
      return tx.businessBoost.create({
        data: {
          businessId: input.businessId,
          packageId: input.packageId,
          userId: input.userId,
          status: "ACTIVE",
          paymentMethod: input.paymentMethod,
          amount: input.amount,
          startedAt: now,
          expiresAt,
        },
        select: boostSelect,
      });
    });
  }

  private async quoteScheduledBoost(
    pack: { durationDays: number; maxSlots: number },
    slug: string,
    now: Date,
  ) {
    const existing = await this.prisma.businessBoost.findMany({
      where: {
        status: { in: ["ACTIVE", "SCHEDULED"] },
        package: { slug },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { startedAt: true, expiresAt: true },
    });
    const schedule = computeTopAdSchedule({
      now,
      durationDays: pack.durationDays,
      maxSlots: pack.maxSlots,
      existing,
    });
    const activeSlots = existing.filter(
      (boost) =>
        boost.startedAt <= now && (!boost.expiresAt || boost.expiresAt > now),
    ).length;
    return {
      ...schedule,
      maxSlots: Math.max(1, pack.maxSlots),
      activeSlots,
    };
  }

  async adminListPackages() {
    await this.ensureDefaultPackages();
    const packages = await this.prisma.boostPackage.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { boosts: true } } },
    });
    return packages.map(({ _count, ...pack }) => ({
      ...pack,
      features: this.featureList(pack.features),
      rules: this.featureList(pack.rules),
      boostCount: _count.boosts,
    }));
  }

  async adminUpdatePackage(id: string, dto: UpdateBoostPackageDto) {
    const pack = await this.prisma.boostPackage.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!pack) {
      throw new NotFoundException("بسته افزایش بازدید یافت نشد");
    }
    const ladder = isLadderSlug(pack.slug);
    const featured = pack.slug === BOOST_SLUGS.FEATURED;
    const updated = await this.prisma.boostPackage.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        description:
          dto.description === undefined
            ? undefined
            : dto.description.trim() || null,
        price: dto.price,
        durationDays: ladder ? undefined : dto.durationDays,
        isOneTime: ladder ? true : featured ? false : dto.isOneTime,
        maxSlots: dto.maxSlots,
        insertEvery: dto.insertEvery,
        features:
          dto.features === undefined
            ? undefined
            : dto.features.length
              ? dto.features
              : Prisma.JsonNull,
        rules:
          dto.rules === undefined
            ? undefined
            : dto.rules.length
              ? dto.rules
              : Prisma.JsonNull,
        isActive: dto.isActive,
        sortOrder: dto.sortOrder,
      },
    });
    return {
      ...updated,
      features: this.featureList(updated.features),
      rules: this.featureList(updated.rules),
    };
  }

  adminListHistory() {
    return this.prisma.businessBoost.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        ...boostSelect,
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            publicCode: true,
            city: { select: { name: true } },
            category: { select: { name: true } },
            owner: { select: { id: true, fullName: true, phone: true } },
          },
        },
        user: { select: { id: true, fullName: true, phone: true } },
      },
    });
  }

  private featureList(value: Prisma.JsonValue | null): string[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.filter((item): item is string => typeof item === "string");
  }

  private async assertOwnership(ownerId: string, businessId: string) {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: { ownerId: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    if (business.ownerId !== ownerId) {
      throw new ForbiddenException("دسترسی به این کسب‌وکار مجاز نیست");
    }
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
