import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ChabokanAiConfig } from "../../config/configuration";

export interface ChabokanChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChabokanChatInput {
  model: string;
  messages: ChabokanChatMessage[];
  baseUrl?: string | null;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high" | "max";
}

export interface ChabokanChatResult {
  content: string;
  model: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    /** Reasoning tokens included inside completionTokens (OpenAI semantics). */
    reasoningTokens?: number;
    /** Prompt tokens served from cache. */
    cachedTokens?: number;
    /**
     * Authoritative USD cost reported by Chabokan for this request
     * (`usage.cost` or the `x-chabokan-cost-usd` response header).
     */
    costUsd?: number;
  };
}

export interface ChabokanModelPricing {
  /** Price per prompt token in USD. */
  prompt: number;
  /** Price per completion token in USD. */
  completion: number;
  request: number;
  image: number;
  webSearch: number;
  internalReasoning: number;
  inputCacheRead: number;
  inputCacheWrite: number;
}

export interface ChabokanModelInfo {
  id: string;
  pricing: ChabokanModelPricing | null;
}

interface ChabokanChatResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    cost?: number | string;
    prompt_tokens_details?: {
      cached_tokens?: number;
    };
    completion_tokens_details?: {
      reasoning_tokens?: number;
    };
  };
}

interface ChabokanModelsResponse {
  data?: Array<Record<string, unknown>>;
  models?: Array<Record<string, unknown>>;
}

/**
 * Minimal OpenAI-compatible client for Chabokan AI.
 *
 * The service deliberately uses plain fetch so it can be copied into other
 * Node.js projects without adding an SDK dependency. See
 * docs/chabokan-ai-integration.md for a reusable integration guide.
 */
@Injectable()
export class ChabokanAiService {
  private readonly logger = new Logger(ChabokanAiService.name);
  private readonly config: ChabokanAiConfig;

  constructor(config: ConfigService) {
    this.config = config.getOrThrow<ChabokanAiConfig>("chabokanAi");
  }

  get isEnabled(): boolean {
    return this.config.enabled;
  }

  get defaultModel(): string {
    return this.config.defaultModel;
  }

  async listModels(baseUrl?: string | null): Promise<ChabokanModelInfo[]> {
    if (!this.config.enabled) {
      throw new ServiceUnavailableException(
        "کلید هوش مصنوعی چابکان تنظیم نشده است (CHABOKAN_AI_API_KEY)",
      );
    }
    const root = (baseUrl || this.config.baseUrl).replace(/\/+$/, "");
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Math.min(this.config.timeoutMs, 15000),
    );
    try {
      const response = await fetch(`${root}/models`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      });
      const body = await response.text();
      if (!response.ok) {
        this.logger.error(
          `Chabokan AI /models HTTP ${response.status}: ${body.slice(0, 300)}`,
        );
        throw this.mapHttpError(response.status);
      }
      let payload: unknown = null;
      try {
        payload = JSON.parse(body);
      } catch {
        payload = null;
      }
      const rawModels = Array.isArray(payload)
        ? (payload as Array<Record<string, unknown>>)
        : [
            ...((payload as ChabokanModelsResponse | null)?.data ?? []),
            ...((payload as ChabokanModelsResponse | null)?.models ?? []),
          ];
      return rawModels
        .map((item) => this.parseModelInfo(item))
        .filter((item): item is ChabokanModelInfo => Boolean(item));
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.error(`Chabokan AI /models request failed: ${String(error)}`);
      throw new ServiceUnavailableException(
        "ارتباط با سرویس مدل‌های چابکان برقرار نشد؛ دوباره تلاش کنید",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async getModelPricing(
    modelId: string,
    baseUrl?: string | null,
  ): Promise<ChabokanModelPricing | null> {
    const models = await this.listModels(baseUrl);
    return models.find((model) => model.id === modelId)?.pricing ?? null;
  }

  async chatCompletion(input: ChabokanChatInput): Promise<ChabokanChatResult> {
    if (!this.config.enabled) {
      throw new ServiceUnavailableException(
        "کلید هوش مصنوعی چابکان تنظیم نشده است (CHABOKAN_AI_API_KEY)",
      );
    }
    const model = input.model.trim();
    if (!model) {
      throw new BadRequestException("شناسه مدل هوش مصنوعی مشخص نیست");
    }

    const baseUrl = (input.baseUrl || this.config.baseUrl).replace(/\/+$/, "");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: input.messages,
          temperature: input.temperature ?? 0.35,
          max_tokens: input.maxTokens ?? 2500,
          ...(input.reasoningEffort
            ? { reasoning: { effort: input.reasoningEffort } }
            : {}),
        }),
        signal: controller.signal,
      });
      const body = await response.text();
      if (!response.ok) {
        this.logger.error(
          `Chabokan AI HTTP ${response.status} for model ${model}: ${body.slice(0, 300)}`,
        );
        throw this.mapHttpError(response.status);
      }

      let payload: ChabokanChatResponse | null = null;
      try {
        payload = JSON.parse(body) as ChabokanChatResponse;
      } catch {
        payload = null;
      }

      const rawContent = payload?.choices?.[0]?.message?.content;
      const content = Array.isArray(rawContent)
        ? rawContent
            .map((part) => (typeof part.text === "string" ? part.text : ""))
            .join("")
        : typeof rawContent === "string"
          ? rawContent
          : "";
      if (!content.trim()) {
        this.logger.error(
          `Chabokan AI returned an empty response for model ${model}`,
        );
        throw new ServiceUnavailableException(
          "پاسخ نامعتبر از سرویس هوش مصنوعی چابکان دریافت شد",
        );
      }

      const usage = payload?.usage;
      const reportedCostUsd =
        this.parsePrice(usage?.cost) ??
        this.parsePrice(response.headers.get("x-chabokan-cost-usd"));
      const reasoningTokens =
        this.parseCount(usage?.completion_tokens_details?.reasoning_tokens) ??
        this.parseCount(response.headers.get("x-chabokan-reasoning-tokens"));
      const cachedTokens = this.parseCount(
        usage?.prompt_tokens_details?.cached_tokens,
      );
      const hasUsageDetails =
        usage != null ||
        reportedCostUsd != null ||
        reasoningTokens != null ||
        cachedTokens != null;

      return {
        content,
        model,
        usage: hasUsageDetails
          ? {
              promptTokens: usage?.prompt_tokens,
              completionTokens: usage?.completion_tokens,
              totalTokens: usage?.total_tokens,
              ...(reasoningTokens != null
                ? { reasoningTokens }
                : {}),
              ...(cachedTokens != null ? { cachedTokens } : {}),
              ...(reportedCostUsd != null ? { costUsd: reportedCostUsd } : {}),
            }
          : undefined,
      };
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.error(`Chabokan AI request failed: ${String(error)}`);
      throw new ServiceUnavailableException(
        "ارتباط با هوش مصنوعی چابکان برقرار نشد؛ دوباره تلاش کنید",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private mapHttpError(status: number): ServiceUnavailableException {
    switch (status) {
      case 401:
        return new ServiceUnavailableException(
          "کلید API چابکان نامعتبر است؛ مقدار CHABOKAN_AI_API_KEY را بررسی کنید",
        );
      case 402:
        return new ServiceUnavailableException(
          "اعتبار سرویس هوش مصنوعی چابکان کافی نیست",
        );
      case 404:
        return new ServiceUnavailableException(
          "مدل انتخاب‌شده در سرویس چابکان پیدا نشد",
        );
      case 429:
        return new ServiceUnavailableException(
          "سقف مصرف هوش مصنوعی چابکان تکمیل شده است؛ کمی بعد دوباره تلاش کنید",
        );
      default:
        return new ServiceUnavailableException(
          "سرویس هوش مصنوعی چابکان در حال حاضر پاسخ نمی‌دهد",
        );
    }
  }

  private parseModelInfo(
    item: Record<string, unknown>,
  ): ChabokanModelInfo | null {
    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!id) {
      return null;
    }
    const rawPricing =
      item.pricing && typeof item.pricing === "object"
        ? (item.pricing as Record<string, unknown>)
        : null;
    if (!rawPricing) {
      return { id, pricing: null };
    }
    const prompt = this.parsePrice(rawPricing.prompt);
    const completion = this.parsePrice(rawPricing.completion);
    if (prompt === null || completion === null) {
      return { id, pricing: null };
    }
    return {
      id,
      pricing: {
        prompt,
        completion,
        request: this.parsePrice(rawPricing.request) ?? 0,
        image: this.parsePrice(rawPricing.image) ?? 0,
        webSearch: this.parsePrice(rawPricing.web_search) ?? 0,
        internalReasoning:
          this.parsePrice(rawPricing.internal_reasoning) ?? 0,
        inputCacheRead: this.parsePrice(rawPricing.input_cache_read) ?? 0,
        inputCacheWrite: this.parsePrice(rawPricing.input_cache_write) ?? 0,
      },
    };
  }

  private parsePrice(value: unknown): number | null {
    if (typeof value === "number") {
      return Number.isFinite(value) && value >= 0 ? value : null;
    }
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
    }
    return null;
  }

  private parseCount(value: unknown): number | null {
    const parsed = this.parsePrice(value);
    if (parsed == null) {
      return null;
    }
    return Math.max(0, Math.round(parsed));
  }
}
