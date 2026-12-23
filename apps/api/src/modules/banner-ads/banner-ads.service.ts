import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  PaymentStatus,
  Prisma,
  WalletTransactionType,
} from "../../generated/prisma/client";
import { AiModelsService } from "../ai/ai-models.service";
import { ChabokanAiService } from "../ai/chabokan-ai.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PaypingService } from "../payments/payping.service";
import { WalletService } from "../wallet/wallet.service";
import {
  BANNER_COMPLETION_MAX_TOKENS,
  BANNER_SYSTEM_PROMPT,
  computeBannerActualCost,
  computeBannerExtraCharge,
  composeBannerPrompt,
  extractBannerHtmlFromModelOutput,
  insertBannerAds,
  normalizeBannerTargetUrl,
  sanitizeBannerHtml,
  shuffleBannerAds,
  validateBannerColor,
} from "./banner-ad.helpers";
import {
  BannerPricingService,
  type BannerPricingEstimate,
} from "./banner-pricing.service";
import {
  type AdminUpdateBannerAdDto,
  type ApproveBannerAdDto,
  type BannerAdPaymentMethod,
  type CreateBannerPromptDto,
  type GenerateBannerAdDto,
  type QueryAdminBannerAdsDto,
  type RecordBannerAdClickDto,
  type RejectBannerAdDto,
  type UpdateBannerAdDto,
  type UpdateBannerAdSettingsDto,
  type UpdateBannerPromptDto,
} from "./dto/banner-ad.dto";

const SETTING_ID = "default";
const DAY_MS = 24 * 60 * 60 * 1000;

const DEFAULT_PROMPTS: Array<{
  title: string;
  description: string;
  promptTemplate: string;
  sampleImageUrl: string;
  defaultPrimaryColor: string;
  defaultSecondaryColor: string;
  sortOrder: number;
}> = [
  {
    title: "پیشنهاد ویژه",
    description: "بنر آبی و اعتمادساز برای معرفی پیشنهاد ویژه کسب‌وکار",
    sampleImageUrl: "/banner-samples/offer-blue.svg",
    defaultPrimaryColor: "#0a66c2",
    defaultSecondaryColor: "#eaf2ff",
    sortOrder: 0,
    promptTemplate: [
      "یک بنر تبلیغاتی مربعی (۱ به ۱) برای کسب‌وکار «{businessName}» در شهر «{cityName}» و دسته‌بندی «{categoryName}» طراحی کن.",
      "موضوع تبلیغ: {topic}",
      "شعار اصلی: {slogan}",
      "متن دکمه: {ctaLabel}",
      "رنگ اصلی: {primaryColor}",
      "رنگ مکمل: {secondaryColor}",
      "توضیح کوتاه کسب‌وکار: {businessDescription}",
      "تلفن کسب‌وکار: {businessPhone}",
      "آدرس کسب‌وکار: {businessAddress}",
      "وب‌سایت کسب‌وکار: {businessWebsite}",
      "لوگو (در صورت وجود): {logoUrl}",
      "آدرس مقصد (فقط برای درک موضوع، لینک قابل کلیک نساز): {targetUrl}",
      "سبک: تمیز، حرفه‌ای، خوانا در موبایل و مناسب لیست کسب‌وکارها.",
    ].join("\n"),
  },
  {
    title: "معرفی خدمات",
    description: "بنر سبز و آرام برای معرفی خدمات و مزیت‌های کسب‌وکار",
    sampleImageUrl: "/banner-samples/service-green.svg",
    defaultPrimaryColor: "#067647",
    defaultSecondaryColor: "#e9f8f0",
    sortOrder: 1,
    promptTemplate: [
      "یک بنر تبلیغاتی مربعی (۱ به ۱) برای معرفی خدمات «{businessName}» در «{cityName}» طراحی کن.",
      "دسته‌بندی: {categoryName}",
      "موضوع: {topic}",
      "شعار: {slogan}",
      "دعوت به اقدام: {ctaLabel}",
      "رنگ اصلی: {primaryColor}",
      "رنگ مکمل: {secondaryColor}",
      "اطلاعات کسب‌وکار: {businessDescription}",
      "تلفن: {businessPhone}",
      "آدرس: {businessAddress}",
      "وب‌سایت: {businessWebsite}",
      "لوگو: {logoUrl}",
      "سبک: سبز و آرام، با تمرکز بر اعتماد، کیفیت خدمات و خوانایی بالا.",
    ].join("\n"),
  },
  {
    title: "تخفیف و فروش",
    description: "بنر پرانرژی نارنجی برای تخفیف، جشنواره و فروش ویژه",
    sampleImageUrl: "/banner-samples/sale-orange.svg",
    defaultPrimaryColor: "#c2410c",
    defaultSecondaryColor: "#fff1e6",
    sortOrder: 2,
    promptTemplate: [
      "یک بنر تبلیغاتی مربعی (۱ به ۱) برای کمپین فروش «{businessName}» در «{cityName}» طراحی کن.",
      "موضوع کمپین: {topic}",
      "شعار فروش: {slogan}",
      "دعوت به اقدام: {ctaLabel}",
      "رنگ اصلی: {primaryColor}",
      "رنگ مکمل: {secondaryColor}",
      "توضیح کسب‌وکار: {businessDescription}",
      "تلفن: {businessPhone}",
      "آدرس: {businessAddress}",
      "وب‌سایت: {businessWebsite}",
      "لوگو: {logoUrl}",
      "سبک: پرانرژی، جشنواره‌ای و فروش‌محور با کنتراست قوی و بدون شلوغی.",
    ].join("\n"),
  },
  {
    title: "برندینگ لوکس",
    description: "بنر تیره و طلایی برای برندهای لوکس و خدمات ویژه",
    sampleImageUrl: "/banner-samples/luxury-gold.svg",
    defaultPrimaryColor: "#111827",
    defaultSecondaryColor: "#d4a72c",
    sortOrder: 3,
    promptTemplate: [
      "یک بنر تبلیغاتی مربعی (۱ به ۱) با حس لوکس برای برند «{businessName}» در «{cityName}» طراحی کن.",
      "دسته‌بندی: {categoryName}",
      "پیام اصلی: {topic}",
      "شعار: {slogan}",
      "دعوت به اقدام: {ctaLabel}",
      "رنگ اصلی: {primaryColor}",
      "رنگ مکمل: {secondaryColor}",
      "اطلاعات کسب‌وکار: {businessDescription}",
      "تلفن: {businessPhone}",
      "آدرس: {businessAddress}",
      "وب‌سایت: {businessWebsite}",
      "لوگو: {logoUrl}",
      "سبک: مینیمال و لوکس، پس‌زمینه تیره، جزئیات طلایی، تایپوگرافی شکیل و فضای منفی کافی.",
    ].join("\n"),
  },
];

const publicBannerSelect = {
  id: true,
  title: true,
  html: true,
  targetUrl: true,
  ctaLabel: true,
} as const;

const businessBannerSelect = {
  id: true,
  businessId: true,
  promptTemplateId: true,
  title: true,
  topic: true,
  slogan: true,
  ctaLabel: true,
  targetUrl: true,
  html: true,
  aiModel: true,
  primaryColor: true,
  secondaryColor: true,
  cityId: true,
  categoryId: true,
  status: true,
  price: true,
  durationDays: true,
  estimatedPromptTokens: true,
  estimatedCompletionTokens: true,
  estimatedCostUsd: true,
  estimatedCostToman: true,
  usdRateToman: true,
  promptPriceUsd: true,
  completionPriceUsd: true,
  actualPromptTokens: true,
  actualCompletionTokens: true,
  actualCostUsd: true,
  actualCostToman: true,
  generationError: true,
  paymentMethod: true,
  paymentReference: true,
  paidAt: true,
  approvedAt: true,
  rejectedAt: true,
  rejectionReason: true,
  refundedAt: true,
  startedAt: true,
  expiresAt: true,
  impressionCount: true,
  clickCount: true,
  createdAt: true,
  updatedAt: true,
  city: { select: { id: true, name: true, slug: true } },
  category: { select: { id: true, name: true, slug: true } },
} as const;

const adminBannerSelect = {
  ...businessBannerSelect,
  user: { select: { id: true, fullName: true, phone: true, email: true } },
  business: {
    select: {
      id: true,
      name: true,
      slug: true,
      publicCode: true,
      owner: { select: { id: true, fullName: true, phone: true } },
    },
  },
  promptTemplate: { select: { id: true, title: true } },
} as const;

export interface PublicBannerAd {
  id: string;
  title: string;
  html: string;
  targetUrl: string | null;
  ctaLabel: string | null;
}

@Injectable()
export class BannerAdsService implements OnModuleInit {
  private readonly logger = new Logger(BannerAdsService.name);
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly payping: PaypingService,
    private readonly chabokan: ChabokanAiService,
    private readonly aiModels: AiModelsService,
    private readonly pricing: BannerPricingService,
    private readonly notifications: NotificationsService,
    config: ConfigService,
  ) {
    this.publicBaseUrl = (
      config.get<string>("payping.publicBaseUrl") ?? "https://shomalicard.ir"
    ).replace(/\/+$/, "");
  }

  async onModuleInit(): Promise<void> {
    await this.ensureSettings().catch(() => undefined);
    await this.ensureDefaultPrompts().catch(() => undefined);
    await this.expireAds().catch(() => undefined);
  }

  private async ensureSettings() {
    const existing = await this.prisma.bannerAdSetting.findUnique({
      where: { id: SETTING_ID },
    });
    if (existing) {
      return existing;
    }
    return this.prisma.bannerAdSetting.create({
      data: { id: SETTING_ID },
    });
  }

  private async ensureDefaultPrompts() {
    const count = await this.prisma.bannerPromptTemplate.count();
    if (count > 0) {
      return;
    }
    await this.prisma.bannerPromptTemplate.createMany({
      data: DEFAULT_PROMPTS,
    });
  }

  async getSettings() {
    return this.ensureSettings();
  }

  async updateSettings(dto: UpdateBannerAdSettingsDto, adminId: string) {
    const current = await this.ensureSettings();
    return this.prisma.bannerAdSetting.update({
      where: { id: SETTING_ID },
      data: {
        isEnabled: dto.isEnabled ?? current.isEnabled,
        price: dto.price ?? current.price,
        durationDays: dto.durationDays ?? current.durationDays,
        insertEvery: dto.insertEvery ?? current.insertEvery,
        updatedBy: adminId,
      },
    });
  }

  listPrompts(includeInactive = false) {
    return this.prisma.bannerPromptTemplate.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
  }

  async createPrompt(dto: CreateBannerPromptDto) {
    return this.prisma.bannerPromptTemplate.create({
      data: {
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        promptTemplate: dto.promptTemplate.trim(),
        sampleImageUrl: dto.sampleImageUrl?.trim() || null,
        defaultPrimaryColor: dto.defaultPrimaryColor
          ? validateBannerColor(dto.defaultPrimaryColor, "رنگ اصلی پیش‌فرض")
          : "#0a66c2",
        defaultSecondaryColor: dto.defaultSecondaryColor
          ? validateBannerColor(dto.defaultSecondaryColor, "رنگ مکمل پیش‌فرض")
          : "#eaf2ff",
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async updatePrompt(id: string, dto: UpdateBannerPromptDto) {
    const prompt = await this.prisma.bannerPromptTemplate.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!prompt) {
      throw new NotFoundException("پرامپت بنر یافت نشد");
    }
    return this.prisma.bannerPromptTemplate.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        description:
          dto.description === undefined
            ? undefined
            : dto.description.trim() || null,
        promptTemplate: dto.promptTemplate?.trim(),
        sampleImageUrl:
          dto.sampleImageUrl === undefined
            ? undefined
            : dto.sampleImageUrl.trim() || null,
        defaultPrimaryColor: dto.defaultPrimaryColor
          ? validateBannerColor(dto.defaultPrimaryColor, "رنگ اصلی پیش‌فرض")
          : undefined,
        defaultSecondaryColor: dto.defaultSecondaryColor
          ? validateBannerColor(dto.defaultSecondaryColor, "رنگ مکمل پیش‌فرض")
          : undefined,
        isActive: dto.isActive,
        sortOrder: dto.sortOrder,
      },
    });
  }

  async removePrompt(id: string) {
    const prompt = await this.prisma.bannerPromptTemplate.findUnique({
      where: { id },
      select: { id: true, _count: { select: { ads: true } } },
    });
    if (!prompt) {
      throw new NotFoundException("پرامپت بنر یافت نشد");
    }
    if (prompt._count.ads > 0) {
      return this.prisma.bannerPromptTemplate.update({
        where: { id },
        data: { isActive: false },
      });
    }
    await this.prisma.bannerPromptTemplate.delete({ where: { id } });
    return { deleted: true };
  }

  async getBusinessWorkspace(userId: string, businessId: string) {
    await this.assertOwnership(userId, businessId);
    await this.expireAds().catch(() => undefined);
    const [business, settings, prompts, ads, activeModel] = await Promise.all([
      this.prisma.business.findFirst({
        where: { id: businessId, ownerId: userId, deletedAt: null },
        select: {
          id: true,
          name: true,
          description: true,
          logoUrl: true,
          phone: true,
          address: true,
          website: true,
          cityId: true,
          categoryId: true,
          city: { select: { id: true, name: true, slug: true } },
          category: { select: { id: true, name: true, slug: true } },
        },
      }),
      this.getSettings(),
      this.listPrompts(false),
      this.prisma.bannerAd.findMany({
        where: { businessId, userId },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: businessBannerSelect,
      }),
      this.aiModels.findActive(),
    ]);
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    return {
      business,
      settings,
      prompts,
      ads,
      ai: {
        available: this.chabokan.isEnabled && Boolean(activeModel),
        model: activeModel
          ? {
              modelId: activeModel.modelId,
              displayName: activeModel.displayName,
            }
          : null,
      },
    };
  }

  async quote(
    userId: string,
    businessId: string,
    dto: GenerateBannerAdDto,
  ) {
    await this.assertOwnership(userId, businessId);
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("سامانه بنر تبلیغاتی در حال حاضر غیرفعال است");
    }
    this.assertAiReady();
    const context = await this.buildBannerPromptContext(
      userId,
      businessId,
      dto,
    );
    const estimate = await this.pricing.estimate({
      promptUsed: context.promptUsed,
      model: { modelId: context.model.modelId, baseUrl: context.model.baseUrl },
      minPrice: settings.price,
    });
    return this.formatQuote(estimate, settings, context.model);
  }

  async prepare(
    userId: string,
    businessId: string,
    dto: GenerateBannerAdDto,
  ) {
    await this.assertOwnership(userId, businessId);
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("سامانه بنر تبلیغاتی در حال حاضر غیرفعال است");
    }
    this.assertAiReady();
    const context = await this.buildBannerPromptContext(
      userId,
      businessId,
      dto,
    );
    const estimate = await this.pricing.estimate({
      promptUsed: context.promptUsed,
      model: { modelId: context.model.modelId, baseUrl: context.model.baseUrl },
      minPrice: settings.price,
    });
    return this.prisma.bannerAd.create({
      data: {
        businessId,
        userId,
        promptTemplateId: context.promptTemplate.id,
        title: dto.title.trim(),
        topic: dto.topic.trim(),
        slogan: context.slogan || null,
        ctaLabel: context.ctaLabel,
        targetUrl: context.targetUrl,
        html: "",
        promptUsed: context.promptUsed,
        aiModel: context.model.modelId,
        primaryColor: context.primaryColor,
        secondaryColor: context.secondaryColor,
        cityId: context.cityId,
        categoryId: context.categoryId,
        status: "DRAFT",
        price: estimate.finalPrice,
        durationDays: settings.durationDays,
        estimatedPromptTokens: estimate.promptTokens,
        estimatedCompletionTokens: estimate.completionTokens,
        estimatedCostUsd: estimate.costUsd,
        estimatedCostToman: estimate.costToman,
        usdRateToman: estimate.usdRate.rateToman,
        promptPriceUsd: estimate.modelPricing.promptPriceUsd,
        completionPriceUsd: estimate.modelPricing.completionPriceUsd,
      },
      select: businessBannerSelect,
    });
  }

  async generatePaid(userId: string, businessId: string, id: string) {
    await this.assertOwnership(userId, businessId);
    const ad = await this.prisma.bannerAd.findFirst({
      where: { id, businessId, userId },
      select: {
        id: true,
        businessId: true,
        userId: true,
        title: true,
        status: true,
        price: true,
        estimatedCostToman: true,
        promptUsed: true,
        aiModel: true,
        estimatedPromptTokens: true,
        estimatedCompletionTokens: true,
        promptPriceUsd: true,
        completionPriceUsd: true,
        usdRateToman: true,
      },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    if (ad.status !== "PAID") {
      if (ad.status === "PENDING_REVIEW" || ad.status === "ACTIVE") {
        throw new BadRequestException("این بنر قبلاً ساخته شده است");
      }
      throw new BadRequestException(
        "ابتدا هزینه ساخت بنر را پرداخت کنید تا ساخت آغاز شود",
      );
    }
    if (!ad.promptUsed || !ad.aiModel) {
      throw new BadRequestException(
        "اطلاعات پرامپت بنر کامل نیست؛ سفارش را دوباره ثبت کنید",
      );
    }
    this.assertAiReady();
    const model = await this.prisma.aiModel.findFirst({
      where: { provider: "CHABOKAN", modelId: ad.aiModel },
      select: { modelId: true, baseUrl: true },
    });
    let actualCostToman = 0;
    let updated: Prisma.BannerAdGetPayload<{
      select: typeof businessBannerSelect;
    }>;
    try {
      const result = await this.chabokan.chatCompletion({
        model: ad.aiModel,
        baseUrl: model?.baseUrl,
        messages: [
          { role: "system", content: BANNER_SYSTEM_PROMPT },
          { role: "user", content: ad.promptUsed },
        ],
        temperature: 0.35,
        maxTokens: BANNER_COMPLETION_MAX_TOKENS,
        reasoningEffort: "none",
      });
      const html = extractBannerHtmlFromModelOutput(result.content);
      const promptTokens =
        result.usage?.promptTokens ?? ad.estimatedPromptTokens ?? 0;
      const completionTokens =
        result.usage?.completionTokens ?? ad.estimatedCompletionTokens ?? 0;
      let promptPriceUsd = ad.promptPriceUsd;
      let completionPriceUsd = ad.completionPriceUsd;
      if (promptPriceUsd == null || completionPriceUsd == null) {
        const pricing = await this.pricing.getModelPricing({
          modelId: ad.aiModel,
          baseUrl: model?.baseUrl,
        });
        promptPriceUsd = pricing.promptPriceUsd;
        completionPriceUsd = pricing.completionPriceUsd;
      }
      const usdRateToman =
        ad.usdRateToman ??
        (
          await this.pricing.getUsdRate({
            fallbackModel: {
              modelId: ad.aiModel,
              baseUrl: model?.baseUrl,
            },
          })
        ).rateToman;
      const actualCost = computeBannerActualCost({
        reportedCostUsd: result.usage?.costUsd,
        promptTokens,
        completionTokens,
        promptPriceUsd,
        completionPriceUsd,
        usdRateToman,
      });
      const actualCostUsd = actualCost.costUsd;
      actualCostToman = actualCost.costToman;
      updated = await this.prisma.bannerAd.update({
        where: { id: ad.id },
        data: {
          html,
          status: "PENDING_REVIEW",
          actualPromptTokens: promptTokens,
          actualCompletionTokens: completionTokens,
          actualCostUsd,
          actualCostToman,
          generationError: null,
        },
        select: businessBannerSelect,
      });
    } catch (error) {
      await this.prisma.bannerAd
        .update({
          where: { id: ad.id },
          data: {
            generationError: String(
              (error as Error)?.message ?? error,
            ).slice(0, 500),
          },
        })
        .catch(() => undefined);
      throw error;
    }
    await this.settleExtraCost({
      adId: ad.id,
      userId: ad.userId,
      businessId: ad.businessId,
      title: ad.title,
      actualCostToman,
      estimatedCostToman: ad.estimatedCostToman,
      paidPrice: ad.price,
    });
    return updated;
  }

  private async settleExtraCost(input: {
    adId: string;
    userId: string;
    businessId: string;
    title: string;
    actualCostToman: number;
    estimatedCostToman: number | null;
    paidPrice: number;
  }): Promise<void> {
    try {
      const settings = await this.getSettings();
      const extra = computeBannerExtraCharge({
        actualCostToman: input.actualCostToman,
        estimatedCostToman: input.estimatedCostToman,
        minPrice: settings.price,
        paidPrice: input.paidPrice,
      });
      if (extra <= 0) {
        return;
      }
      const entry = await this.wallet.applyEntry(input.userId, -extra, {
        type: WalletTransactionType.USAGE_CHARGE,
        reference: `BAN-EXTRA-${input.adId}`,
        description: `مابه‌التفاوت هزینه واقعی ساخت بنر تبلیغاتی «${input.title}»`,
        gateway: "WALLET",
        metadata: {
          bannerAdId: input.adId,
          actualCostToman: input.actualCostToman,
          estimatedCostToman: input.estimatedCostToman,
          paidPrice: input.paidPrice,
          minPrice: settings.price,
          extraChargeToman: extra,
        },
        allowInactive: true,
        allowNegative: true,
      });
      await this.notifications.emit("banner.cost.extra", input.userId, {
        message: `هزینه واقعی ساخت بنر «${input.title}» از برآورد اولیه بیشتر شد. مبلغ ${extra.toLocaleString("fa-IR")} تومان از کیف پول شما کسر شد.`,
        link: `/business/${input.businessId}/boosts?tab=banner-ads`,
        amount: extra,
        bannerAdId: input.adId,
        walletTransactionId: entry.id,
      });
    } catch (error) {
      this.logger.error(
        `Banner extra cost settlement failed (${input.adId}): ${String(error)}`,
      );
    }
  }

  async updateDraft(
    userId: string,
    businessId: string,
    id: string,
    dto: UpdateBannerAdDto,
  ) {
    await this.assertOwnership(userId, businessId);
    const ad = await this.prisma.bannerAd.findFirst({
      where: { id, businessId, userId },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    if (ad.status !== "DRAFT" && ad.status !== "PENDING_REVIEW") {
      throw new BadRequestException(
        "این بنر قابل ویرایش نیست؛ برای تغییر بنر جدید بسازید",
      );
    }
    if (dto.cityId) {
      const city = await this.prisma.city.findUnique({
        where: { id: dto.cityId },
        select: { id: true },
      });
      if (!city) {
        throw new BadRequestException("شهر هدف معتبر نیست");
      }
    }
    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new BadRequestException("دسته‌بندی هدف معتبر نیست");
      }
    }
    if (ad.status === "PENDING_REVIEW") {
      return this.prisma.bannerAd.update({
        where: { id },
        data: {
          title: dto.title?.trim(),
          topic: dto.topic?.trim(),
          slogan:
            dto.slogan === undefined ? undefined : dto.slogan.trim() || null,
          ctaLabel:
            dto.ctaLabel === undefined ? undefined : dto.ctaLabel.trim() || null,
          targetUrl:
            dto.targetUrl === undefined
              ? undefined
              : normalizeBannerTargetUrl(dto.targetUrl),
          html:
            dto.html === undefined
              ? undefined
              : dto.html.trim()
                ? sanitizeBannerHtml(dto.html)
                : "",
          primaryColor: dto.primaryColor
            ? validateBannerColor(dto.primaryColor, "رنگ اصلی بنر")
            : undefined,
          secondaryColor: dto.secondaryColor
            ? validateBannerColor(dto.secondaryColor, "رنگ مکمل بنر")
            : undefined,
          cityId: dto.cityId || undefined,
          categoryId: dto.categoryId || undefined,
        },
        select: businessBannerSelect,
      });
    }

    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("سامانه بنر تبلیغاتی در حال حاضر غیرفعال است");
    }
    this.assertAiReady();
    const merged: GenerateBannerAdDto = {
      title: dto.title?.trim() || ad.title,
      topic: dto.topic?.trim() || ad.topic || "",
      slogan: dto.slogan === undefined ? ad.slogan ?? "" : dto.slogan,
      ctaLabel: dto.ctaLabel === undefined ? ad.ctaLabel ?? "" : dto.ctaLabel,
      targetUrl:
        dto.targetUrl === undefined ? ad.targetUrl ?? "" : dto.targetUrl,
      primaryColor: dto.primaryColor ?? ad.primaryColor,
      secondaryColor: dto.secondaryColor ?? ad.secondaryColor,
      cityId: dto.cityId ?? ad.cityId ?? "",
      categoryId: dto.categoryId ?? ad.categoryId ?? "",
      promptTemplateId: dto.promptTemplateId ?? ad.promptTemplateId ?? "",
    };
    const context = await this.buildBannerPromptContext(
      userId,
      businessId,
      merged,
    );
    const estimate = await this.pricing.estimate({
      promptUsed: context.promptUsed,
      model: { modelId: context.model.modelId, baseUrl: context.model.baseUrl },
      minPrice: settings.price,
    });
    return this.prisma.bannerAd.update({
      where: { id },
      data: {
        promptTemplateId: context.promptTemplate.id,
        title: merged.title.trim(),
        topic: merged.topic.trim(),
        slogan: context.slogan || null,
        ctaLabel: context.ctaLabel,
        targetUrl: context.targetUrl,
        html:
          dto.html === undefined
            ? ad.html
            : dto.html.trim()
              ? sanitizeBannerHtml(dto.html)
              : "",
        promptUsed: context.promptUsed,
        aiModel: context.model.modelId,
        primaryColor: context.primaryColor,
        secondaryColor: context.secondaryColor,
        cityId: context.cityId,
        categoryId: context.categoryId,
        price: estimate.finalPrice,
        estimatedPromptTokens: estimate.promptTokens,
        estimatedCompletionTokens: estimate.completionTokens,
        estimatedCostUsd: estimate.costUsd,
        estimatedCostToman: estimate.costToman,
        usdRateToman: estimate.usdRate.rateToman,
        promptPriceUsd: estimate.modelPricing.promptPriceUsd,
        completionPriceUsd: estimate.modelPricing.completionPriceUsd,
      },
      select: businessBannerSelect,
    });
  }

  async pay(
    userId: string,
    businessId: string,
    id: string,
    method: BannerAdPaymentMethod = "gateway",
  ) {
    await this.assertOwnership(userId, businessId);
    const ad = await this.prisma.bannerAd.findFirst({
      where: { id, businessId, userId },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    if (ad.status !== "DRAFT") {
      throw new BadRequestException("این بنر قبلاً پرداخت یا ارسال شده است");
    }
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new ForbiddenException("سامانه بنر تبلیغاتی در حال حاضر غیرفعال است");
    }
    const price = ad.price;
    const durationDays = ad.durationDays || settings.durationDays;

    if (price <= 0) {
      const updated = await this.prisma.bannerAd.update({
        where: { id: ad.id },
        data: {
          status: "PAID",
          paymentMethod: "FREE",
          paymentReference: null,
          paidAt: new Date(),
          price,
          durationDays,
        },
        select: businessBannerSelect,
      });
      return { mode: "free" as const, paymentUrl: null, ad: updated };
    }

    if (method === "wallet") {
      const walletSettings = await this.wallet.getSettings();
      if (!walletSettings.isEnabled) {
        throw new ForbiddenException("کیف پول در حال حاضر غیرفعال است");
      }
      const wallet = await this.wallet.getOrCreateWallet(userId);
      if (!wallet.isActive) {
        throw new ForbiddenException("کیف پول شما غیرفعال است");
      }
      const reference = `BAN-${ad.id}`;
      await this.wallet.applyEntry(userId, -price, {
        type: WalletTransactionType.USAGE_CHARGE,
        reference,
        description: `پرداخت بنر تبلیغاتی «${ad.title}»`,
        gateway: "WALLET",
        metadata: { bannerAdId: ad.id },
      });
      const updated = await this.prisma.bannerAd.update({
        where: { id: ad.id },
        data: {
          status: "PAID",
          paymentMethod: "WALLET",
          paymentReference: reference,
          paidAt: new Date(),
          price,
          durationDays,
        },
        select: businessBannerSelect,
      });
      return { mode: "wallet" as const, paymentUrl: null, ad: updated };
    }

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
        kind: "BANNER_AD",
        packageId: ad.id,
        packageName: "بنر تبلیغاتی",
        packageSlug: "banner-ad",
        durationDays,
        planCode: "banner-ad",
        amount: price,
        status: PaymentStatus.PENDING,
        gateway: "PAYPING",
        reference: this.generateCode("BAN"),
        invoiceNumber: this.generateInvoiceNumber(),
      },
      select: {
        id: true,
        reference: true,
        invoiceNumber: true,
        amount: true,
      },
    });
    await this.prisma.bannerAd.update({
      where: { id: ad.id },
      data: { paymentReference: payment.reference, price, durationDays },
    });
    const created = await this.payping.createPayment({
      amount: payment.amount,
      returnUrl: `${this.publicBaseUrl}/api/payments/payping/package`,
      clientRefId: payment.reference,
      payerIdentity: user.phone ?? user.email ?? user.id,
      payerName: user.fullName,
      description: `خرید بنر تبلیغاتی «${ad.title}»`,
    });
    if (!created.ok || !created.paymentUrl) {
      await this.prisma.payment.updateMany({
        where: { reference: payment.reference, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.FAILED },
      });
      await this.prisma.bannerAd.update({
        where: { id: ad.id },
        data: { paymentReference: null },
      });
      throw new BadRequestException(created.message);
    }
    return {
      mode: "gateway" as const,
      paymentUrl: created.paymentUrl,
      payment,
    };
  }

  async deleteDraft(userId: string, businessId: string, id: string) {
    await this.assertOwnership(userId, businessId);
    const ad = await this.prisma.bannerAd.findFirst({
      where: { id, businessId, userId },
      select: { id: true, status: true },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    if (ad.status !== "DRAFT") {
      throw new BadRequestException("فقط پیش‌نویس بنر قابل حذف است");
    }
    await this.prisma.bannerAd.delete({ where: { id } });
    return { deleted: true };
  }

  async getActiveForTarget(input: {
    citySlug: string;
    categorySlug: string;
    now?: Date;
  }): Promise<PublicBannerAd[]> {
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      return [];
    }
    const now = input.now ?? new Date();
    const ads = await this.prisma.bannerAd.findMany({
      where: {
        status: "ACTIVE",
        startedAt: { lte: now },
        expiresAt: { gt: now },
        city: { slug: input.citySlug },
        category: { slug: input.categorySlug },
        business: { deletedAt: null, status: "ACTIVE" },
      },
      select: publicBannerSelect,
      take: 50,
    });
    return shuffleBannerAds(ads);
  }

  insertIntoList<T>(input: {
    items: T[];
    ads: PublicBannerAd[];
    insertEvery: number;
    random?: () => number;
    isCountable: (item: T) => boolean;
    createBannerItem: (ad: PublicBannerAd, index: number) => T;
  }): T[] {
    return insertBannerAds(input);
  }

  async recordImpressions(
    adIds: string[],
    context: {
      path?: string;
      citySlug?: string;
      categorySlug?: string;
    },
  ): Promise<void> {
    const ids = Array.from(new Set(adIds));
    if (ids.length === 0) {
      return;
    }
    const now = new Date();
    const activeAds = await this.prisma.bannerAd.findMany({
      where: {
        id: { in: ids },
        status: "ACTIVE",
        startedAt: { lte: now },
        expiresAt: { gt: now },
      },
      select: { id: true },
    });
    await Promise.all(
      activeAds.map(async ({ id: bannerAdId }) => {
        try {
          await this.prisma.$transaction([
            this.prisma.bannerAd.update({
              where: { id: bannerAdId },
              data: { impressionCount: { increment: 1 } },
            }),
            this.prisma.bannerAdEvent.create({
              data: {
                bannerAdId,
                type: "IMPRESSION",
                path: context.path ?? null,
                citySlug: context.citySlug ?? null,
                categorySlug: context.categorySlug ?? null,
              },
            }),
          ]);
        } catch (error) {
          this.logger.warn(
            `Banner impression failed for ${bannerAdId}: ${String(error)}`,
          );
        }
      }),
    );
  }

  async recordClick(id: string, dto: RecordBannerAdClickDto) {
    const now = new Date();
    const ad = await this.prisma.bannerAd.findFirst({
      where: {
        id,
        status: "ACTIVE",
        startedAt: { lte: now },
        expiresAt: { gt: now },
      },
      select: { id: true },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    await this.prisma.$transaction([
      this.prisma.bannerAd.update({
        where: { id },
        data: { clickCount: { increment: 1 } },
      }),
      this.prisma.bannerAdEvent.create({
        data: {
          bannerAdId: id,
          type: "CLICK",
          path: dto.path?.trim() || null,
          citySlug: dto.citySlug?.trim() || null,
          categorySlug: dto.categorySlug?.trim() || null,
        },
      }),
    ]);
    return { recorded: true };
  }

  async adminList(query: QueryAdminBannerAdsDto) {
    await this.expireAds().catch(() => undefined);
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 30;
    const where = query.status ? { status: query.status } : {};
    const [items, total, pendingReview, paid, active, aggregate] =
      await Promise.all([
        this.prisma.bannerAd.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: adminBannerSelect,
        }),
        this.prisma.bannerAd.count({ where }),
        this.prisma.bannerAd.count({ where: { status: "PENDING_REVIEW" } }),
        this.prisma.bannerAd.count({ where: { status: "PAID" } }),
        this.prisma.bannerAd.count({ where: { status: "ACTIVE" } }),
        this.prisma.bannerAd.aggregate({
          _sum: { impressionCount: true, clickCount: true },
        }),
      ]);
    const impressions = aggregate._sum.impressionCount ?? 0;
    const clicks = aggregate._sum.clickCount ?? 0;
    return {
      items,
      total,
      page,
      pageSize,
      stats: {
        pendingReview,
        paid,
        active,
        impressions,
        clicks,
        ctr: impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0,
      },
    };
  }

  async adminUpdateAd(id: string, dto: AdminUpdateBannerAdDto) {
    const ad = await this.prisma.bannerAd.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    return this.prisma.bannerAd.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        ctaLabel:
          dto.ctaLabel === undefined ? undefined : dto.ctaLabel.trim() || null,
        targetUrl:
          dto.targetUrl === undefined
            ? undefined
            : normalizeBannerTargetUrl(dto.targetUrl),
        html: dto.html === undefined ? undefined : sanitizeBannerHtml(dto.html),
      },
      select: adminBannerSelect,
    });
  }

  async approve(id: string, dto: ApproveBannerAdDto) {
    const ad = await this.prisma.bannerAd.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    if (ad.status !== "PENDING_REVIEW") {
      throw new BadRequestException("فقط بنرهای در انتظار بررسی قابل تأیید هستند");
    }
    const settings = await this.getSettings();
    const durationDays = dto.durationDays ?? settings.durationDays;
    const now = new Date();
    return this.prisma.bannerAd.update({
      where: { id },
      data: {
        status: "ACTIVE",
        durationDays,
        approvedAt: now,
        startedAt: now,
        expiresAt: new Date(now.getTime() + durationDays * DAY_MS),
        rejectedAt: null,
        rejectionReason: null,
      },
      select: adminBannerSelect,
    });
  }

  async reject(id: string, dto: RejectBannerAdDto) {
    const ad = await this.prisma.bannerAd.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        title: true,
        status: true,
        price: true,
        paymentMethod: true,
        paymentReference: true,
        refundedAt: true,
        refundTransactionId: true,
      },
    });
    if (!ad) {
      throw new NotFoundException("بنر تبلیغاتی یافت نشد");
    }
    if (ad.status !== "PENDING_REVIEW") {
      throw new BadRequestException("فقط بنرهای در انتظار بررسی قابل رد هستند");
    }

    let refundedAt = ad.refundedAt;
    let refundTransactionId = ad.refundTransactionId;
    if (ad.price > 0 && !ad.refundedAt) {
      const entry = await this.wallet.applyEntry(ad.userId, ad.price, {
        type: WalletTransactionType.REFUND,
        reference: `BAN-REFUND-${ad.id}`,
        description: `بازگشت وجه بنر تبلیغاتی «${ad.title}»`,
        metadata: { bannerAdId: ad.id },
        allowInactive: true,
      });
      refundedAt = new Date();
      refundTransactionId = entry.id;
    }

    const updated = await this.prisma.bannerAd.update({
      where: { id },
      data: {
        status: "REJECTED",
        rejectedAt: new Date(),
        rejectionReason: dto.reason.trim(),
        refundedAt,
        refundTransactionId,
      },
      select: adminBannerSelect,
    });

    if (ad.paymentMethod === "GATEWAY" && ad.paymentReference) {
      await this.prisma.payment
        .updateMany({
          where: {
            reference: ad.paymentReference,
            kind: "BANNER_AD",
            status: PaymentStatus.PAID,
          },
          data: { status: PaymentStatus.REFUNDED },
        })
        .catch(() => undefined);
    }
    return updated;
  }

  async getAdminPricing(options?: { forceRefresh?: boolean }) {
    const [settings, model] = await Promise.all([
      this.getSettings(),
      this.aiModels.findActive(),
    ]);
    if (!this.chabokan.isEnabled) {
      throw new ServiceUnavailableException(
        "کلید هوش مصنوعی چابکان تنظیم نشده است (CHABOKAN_AI_API_KEY)",
      );
    }
    if (!model) {
      throw new ServiceUnavailableException(
        "هیچ مدل هوش مصنوعی فعالی در پنل ادمین تعریف نشده است",
      );
    }
    const samplePrompt = composeBannerPrompt(
      [
        "یک بنر تبلیغاتی برای کسب‌وکار «رستوران نمونه» در شهر «رشت» و دسته‌بندی «رستوران و کافه» طراحی کن.",
        "موضوع تبلیغ: تخفیف ویژه ناهار",
        "شعار اصلی: طعم بی‌نظیر شمال",
        "متن دکمه: مشاهده منو",
        "رنگ اصلی: #0a66c2",
        "رنگ مکمل: #eaf2ff",
      ].join("\n"),
      {},
    );
    const estimate = await this.pricing.estimate({
      promptUsed: samplePrompt,
      model: { modelId: model.modelId, baseUrl: model.baseUrl },
      minPrice: settings.price,
      forceRefresh: options?.forceRefresh,
    });
    return {
      settings,
      model: {
        modelId: model.modelId,
        displayName: model.displayName,
      },
      estimate,
    };
  }

  refreshAdminPricing() {
    return this.getAdminPricing({ forceRefresh: true });
  }

  private assertAiReady() {
    if (!this.chabokan.isEnabled) {
      throw new ServiceUnavailableException(
        "کلید هوش مصنوعی چابکان تنظیم نشده است (CHABOKAN_AI_API_KEY)",
      );
    }
  }

  private formatQuote(
    estimate: BannerPricingEstimate,
    settings: { durationDays: number; insertEvery: number },
    model: { modelId: string; displayName: string },
  ) {
    return {
      price: estimate.finalPrice,
      minPrice: estimate.minPrice,
      estimatedCostToman: estimate.costToman,
      estimatedCostUsd: estimate.costUsd,
      estimatedPromptTokens: estimate.promptTokens,
      estimatedCompletionTokens: estimate.completionTokens,
      usdRateToman: estimate.usdRate.rateToman,
      usdRateRial: estimate.usdRate.rateRial,
      usdRateSource: estimate.usdRate.source,
      usdRateFetchedAt: estimate.usdRate.fetchedAt,
      promptPriceUsd: estimate.modelPricing.promptPriceUsd,
      completionPriceUsd: estimate.modelPricing.completionPriceUsd,
      durationDays: settings.durationDays,
      insertEvery: settings.insertEvery,
      aiAvailable: this.chabokan.isEnabled,
      model: {
        modelId: model.modelId,
        displayName: model.displayName,
      },
    };
  }

  private async buildBannerPromptContext(
    userId: string,
    businessId: string,
    dto: GenerateBannerAdDto,
  ) {
    const [business, promptTemplate, model] = await Promise.all([
      this.prisma.business.findFirst({
        where: { id: businessId, ownerId: userId, deletedAt: null },
        select: {
          id: true,
          name: true,
          description: true,
          logoUrl: true,
          phone: true,
          address: true,
          website: true,
          cityId: true,
          categoryId: true,
          city: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
        },
      }),
      this.prisma.bannerPromptTemplate.findFirst({
        where: { id: dto.promptTemplateId, isActive: true },
      }),
      this.aiModels.resolveActive(),
    ]);
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    if (!promptTemplate) {
      throw new NotFoundException("نمونه بنر انتخاب‌شده یافت نشد");
    }
    const cityId = dto.cityId?.trim() || business.cityId;
    const categoryId = dto.categoryId?.trim() || business.categoryId;
    if (!cityId || !categoryId) {
      throw new BadRequestException(
        "برای هدفمندسازی بنر، شهر و دسته‌بندی کسب‌وکار یا مقصد را انتخاب کنید",
      );
    }
    const [city, category] = await Promise.all([
      this.prisma.city.findUnique({
        where: { id: cityId },
        select: { id: true, name: true },
      }),
      this.prisma.category.findUnique({
        where: { id: categoryId },
        select: { id: true, name: true },
      }),
    ]);
    if (!city || !category) {
      throw new BadRequestException("شهر یا دسته‌بندی هدف معتبر نیست");
    }
    const primaryColor = validateBannerColor(dto.primaryColor, "رنگ اصلی بنر");
    const secondaryColor = validateBannerColor(
      dto.secondaryColor,
      "رنگ مکمل بنر",
    );
    const targetUrl = normalizeBannerTargetUrl(dto.targetUrl);
    const ctaLabel = dto.ctaLabel?.trim() || "مشاهده";
    const slogan = dto.slogan?.trim() || "";
    const promptUsed = composeBannerPrompt(promptTemplate.promptTemplate, {
      businessName: business.name,
      businessDescription: business.description ?? "",
      businessPhone: business.phone ?? "",
      businessAddress: business.address ?? "",
      businessWebsite: business.website ?? "",
      cityName: city.name,
      categoryName: category.name,
      topic: dto.topic,
      slogan,
      primaryColor,
      secondaryColor,
      ctaLabel,
      targetUrl: targetUrl ?? "",
      logoUrl: business.logoUrl ?? "",
    });
    return {
      business,
      promptTemplate,
      model,
      city,
      category,
      cityId,
      categoryId,
      primaryColor,
      secondaryColor,
      targetUrl,
      ctaLabel,
      slogan,
      promptUsed,
    };
  }

  private async expireAds() {
    await this.prisma.bannerAd.updateMany({
      where: {
        status: "ACTIVE",
        expiresAt: { lte: new Date() },
      },
      data: { status: "EXPIRED" },
    });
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
