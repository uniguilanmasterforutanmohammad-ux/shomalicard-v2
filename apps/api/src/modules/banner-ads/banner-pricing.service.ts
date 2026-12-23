import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  ChabokanAiService,
  type ChabokanModelPricing,
} from "../ai/chabokan-ai.service";
import {
  BANNER_ESTIMATED_COMPLETION_TOKENS,
  BANNER_SYSTEM_PROMPT,
  computeBannerPrice,
  estimateBannerTokens,
  parseTgjuUsdRate,
} from "./banner-ad.helpers";

const TGJU_URL = "https://www.tgju.org/profile/price_dollar_rl";
const USD_CACHE_TTL_MS = 10 * 60 * 1000;
const MODEL_PRICING_CACHE_TTL_MS = 60 * 60 * 1000;
const TGJU_TIMEOUT_MS = 15000;

export interface BannerUsdRate {
  rateToman: number;
  rateRial: number;
  source: "TGJU" | "DB_FALLBACK";
  fetchedAt: string;
  cached: boolean;
}

export interface BannerModelPricingInfo {
  modelId: string;
  promptPriceUsd: number;
  completionPriceUsd: number;
  requestPriceUsd: number;
  imagePriceUsd: number;
  webSearchPriceUsd: number;
  internalReasoningPriceUsd: number;
  inputCacheReadPriceUsd: number;
  inputCacheWritePriceUsd: number;
}

export interface BannerPricingEstimate {
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  costToman: number;
  minPrice: number;
  finalPrice: number;
  usdRate: BannerUsdRate;
  modelPricing: BannerModelPricingInfo;
}

@Injectable()
export class BannerPricingService {
  private readonly logger = new Logger(BannerPricingService.name);
  private usdCache: { rate: BannerUsdRate; expiresAt: number } | null = null;
  private readonly modelCache = new Map<
    string,
    { pricing: ChabokanModelPricing; expiresAt: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly chabokan: ChabokanAiService,
  ) {}

  async getUsdRate(options?: {
    forceRefresh?: boolean;
    fallbackModel?: { modelId: string; baseUrl?: string | null };
  }): Promise<BannerUsdRate> {
    const now = Date.now();
    if (
      !options?.forceRefresh &&
      this.usdCache &&
      this.usdCache.expiresAt > now
    ) {
      return { ...this.usdCache.rate, cached: true };
    }
    try {
      const rate = await this.fetchTgjuRate(options?.fallbackModel);
      this.usdCache = { rate, expiresAt: now + USD_CACHE_TTL_MS };
      await this.persistUsdRate(rate).catch(() => undefined);
      return rate;
    } catch (error) {
      this.logger.warn(`TGJU USD rate fetch failed: ${String(error)}`);
      const stored = await this.getStoredUsdRate();
      if (stored) {
        this.usdCache = { rate: stored, expiresAt: now + USD_CACHE_TTL_MS };
        return stored;
      }
      throw new ServiceUnavailableException(
        "نرخ روز دلار از TGJU دریافت نشد؛ کمی بعد دوباره تلاش کنید",
      );
    }
  }

  async getModelPricing(
    model: { modelId: string; baseUrl?: string | null },
    options?: { forceRefresh?: boolean },
  ): Promise<BannerModelPricingInfo> {
    const now = Date.now();
    const cacheKey = `${model.baseUrl ?? ""}|${model.modelId}`;
    const cached = this.modelCache.get(cacheKey);
    if (!options?.forceRefresh && cached && cached.expiresAt > now) {
      return this.toModelPricingInfo(model.modelId, cached.pricing);
    }
    const pricing = await this.chabokan.getModelPricing(
      model.modelId,
      model.baseUrl,
    );
    if (!pricing) {
      if (cached) {
        return this.toModelPricingInfo(model.modelId, cached.pricing);
      }
      throw new ServiceUnavailableException(
        `قیمت‌گذاری مدل «${model.modelId}» از چابکان دریافت نشد`,
      );
    }
    this.modelCache.set(cacheKey, {
      pricing,
      expiresAt: now + MODEL_PRICING_CACHE_TTL_MS,
    });
    await this.prisma.bannerAdSetting
      .update({
        where: { id: "default" },
        data: { pricingUpdatedAt: new Date() },
      })
      .catch(() => undefined);
    return this.toModelPricingInfo(model.modelId, pricing);
  }

  async estimate(input: {
    promptUsed: string;
    model: { modelId: string; baseUrl?: string | null };
    minPrice: number;
    forceRefresh?: boolean;
  }): Promise<BannerPricingEstimate> {
    const [usdRate, modelPricing] = await Promise.all([
      this.getUsdRate({
        forceRefresh: input.forceRefresh,
        fallbackModel: input.model,
      }),
      this.getModelPricing(input.model, { forceRefresh: input.forceRefresh }),
    ]);
    const promptTokens = estimateBannerTokens(
      `${BANNER_SYSTEM_PROMPT}\n${input.promptUsed}`,
    );
    const completionTokens = BANNER_ESTIMATED_COMPLETION_TOKENS;
    const price = computeBannerPrice({
      promptTokens,
      completionTokens,
      promptPriceUsd: modelPricing.promptPriceUsd,
      completionPriceUsd: modelPricing.completionPriceUsd,
      usdRateToman: usdRate.rateToman,
      minPrice: input.minPrice,
    });
    return {
      promptTokens,
      completionTokens,
      costUsd: price.costUsd,
      costToman: price.costToman,
      minPrice: Math.max(0, Math.round(input.minPrice)),
      finalPrice: price.finalPrice,
      usdRate,
      modelPricing,
    };
  }

  private async fetchTgjuRate(
    fallbackModel?: { modelId: string; baseUrl?: string | null },
  ): Promise<BannerUsdRate> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TGJU_TIMEOUT_MS);
    try {
      const response = await fetch(TGJU_URL, {
        method: "GET",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; ShomalicardBot/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`TGJU HTTP ${response.status}`);
      }
      const html = await response.text();
      const parsed = parseTgjuUsdRate(html);
      if (parsed) {
        return {
          rateToman: parsed.toman,
          rateRial: parsed.rial,
          source: "TGJU",
          fetchedAt: new Date().toISOString(),
          cached: false,
        };
      }
      if (fallbackModel) {
        const aiParsed = await this.extractTgjuUsdRateWithAi(
          html,
          fallbackModel,
        );
        if (aiParsed) {
          return {
            rateToman: aiParsed.toman,
            rateRial: aiParsed.rial,
            source: "TGJU",
            fetchedAt: new Date().toISOString(),
            cached: false,
          };
        }
      }
      throw new Error("TGJU price markup not found");
    } finally {
      clearTimeout(timer);
    }
  }

  private async extractTgjuUsdRateWithAi(
    html: string,
    model: { modelId: string; baseUrl?: string | null },
  ): Promise<{ rial: number; toman: number } | null> {
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const marker = text.indexOf("دلار");
    const snippet =
      marker >= 0
        ? text.slice(Math.max(0, marker - 500), marker + 1500)
        : text.slice(0, 2000);
    try {
      const result = await this.chabokan.chatCompletion({
        model: model.modelId,
        baseUrl: model.baseUrl,
        messages: [
          {
            role: "system",
            content:
              "You extract the USD/IRR last trade price from TGJU page text. Return only the price in Iranian Rial as digits without commas or any explanation.",
          },
          { role: "user", content: snippet },
        ],
        temperature: 0,
        maxTokens: 50,
        reasoningEffort: "none",
      });
      const digits = result.content.replace(/[^\d]/g, "");
      const rial = Number.parseInt(digits, 10);
      if (!Number.isFinite(rial) || rial <= 0) {
        return null;
      }
      return { rial, toman: Math.round(rial / 10) };
    } catch (error) {
      this.logger.warn(
        `Chabokan AI TGJU fallback failed: ${String(error)}`,
      );
      return null;
    }
  }

  private async persistUsdRate(rate: BannerUsdRate): Promise<void> {
    await this.prisma.bannerAdSetting.upsert({
      where: { id: "default" },
      update: {
        usdRateToman: rate.rateToman,
        usdRateUpdatedAt: new Date(rate.fetchedAt),
      },
      create: {
        id: "default",
        usdRateToman: rate.rateToman,
        usdRateUpdatedAt: new Date(rate.fetchedAt),
      },
    });
  }

  private async getStoredUsdRate(): Promise<BannerUsdRate | null> {
    const setting = await this.prisma.bannerAdSetting.findUnique({
      where: { id: "default" },
      select: { usdRateToman: true, usdRateUpdatedAt: true },
    });
    if (!setting?.usdRateToman || setting.usdRateToman <= 0) {
      return null;
    }
    return {
      rateToman: setting.usdRateToman,
      rateRial: setting.usdRateToman * 10,
      source: "DB_FALLBACK",
      fetchedAt: (setting.usdRateUpdatedAt ?? new Date()).toISOString(),
      cached: true,
    };
  }

  private toModelPricingInfo(
    modelId: string,
    pricing: ChabokanModelPricing,
  ): BannerModelPricingInfo {
    return {
      modelId,
      promptPriceUsd: pricing.prompt,
      completionPriceUsd: pricing.completion,
      requestPriceUsd: pricing.request,
      imagePriceUsd: pricing.image,
      webSearchPriceUsd: pricing.webSearch,
      internalReasoningPriceUsd: pricing.internalReasoning,
      inputCacheReadPriceUsd: pricing.inputCacheRead,
      inputCacheWritePriceUsd: pricing.inputCacheWrite,
    };
  }
}
