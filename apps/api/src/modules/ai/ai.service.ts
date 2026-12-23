import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import { convertToWebp } from "../../common/images/image-processing";
import { StorageService } from "../../common/storage/storage.service";
import type { AiConfig } from "../../config/configuration";

export const AI_AD_STYLES = {
  "luxury-studio": {
    label: "استودیوی لوکس",
    prompt:
      "Place the product on a premium studio podium with a dark gradient backdrop, " +
      "soft cinematic rim lighting, subtle reflections and a luxury 3D catalog look.",
  },
  "minimal-white": {
    label: "مینیمال سفید",
    prompt:
      "Place the product on a clean pure-white e-commerce background with soft natural " +
      "shadow, centered composition and bright even lighting.",
  },
  lifestyle: {
    label: "لایف‌استایل",
    prompt:
      "Place the product in a realistic lifestyle scene that fits its use, with warm " +
      "natural light, shallow depth of field and tasteful props.",
  },
  neon: {
    label: "نئون مدرن",
    prompt:
      "Place the product in a modern neon-lit scene with vibrant magenta and cyan " +
      "lighting, glossy floor reflections and an energetic advertising mood.",
  },
  outdoor: {
    label: "طبیعت و فضای باز",
    prompt:
      "Place the product in a bright outdoor scene with natural daylight, greenery or " +
      "sky background and realistic shadows.",
  },
} as const;

export type AiAdStyle = keyof typeof AI_AD_STYLES;

const FIDELITY_RULE =
  "Keep the product exactly as in the input photo: same shape, colors, label text and " +
  "logo. Do not modify, redraw or restyle the product itself; only change the " +
  "background, lighting and composition.";

export interface AiAdResult {
  url: string;
  prompt: string;
  style: AiAdStyle;
  model: string;
}

interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly config: AiConfig;

  constructor(
    config: ConfigService,
    private readonly storage: StorageService,
  ) {
    this.config = config.getOrThrow<AiConfig>("ai");
  }

  get isEnabled(): boolean {
    return this.config.enabled;
  }

  async generateProductAd(
    userId: string,
    file: UploadedImage,
    options: { style?: string; prompt?: string },
  ): Promise<AiAdResult> {
    if (!this.config.enabled) {
      throw new ServiceUnavailableException(
        "سرویس هوش مصنوعی پیکربندی نشده است (OPENAI_API_KEY)",
      );
    }
    const style = this.resolveStyle(options.style);
    const prompt = [
      FIDELITY_RULE,
      AI_AD_STYLES[style].prompt,
      options.prompt?.trim(),
    ]
      .filter(Boolean)
      .join(" ");

    const image = await this.requestImage(file, prompt);
    const webp = await convertToWebp(image);
    const objectName = `ai-ads/${userId}/${randomUUID()}.webp`;
    const url = await this.storage.upload(objectName, webp, "image/webp");
    return { url, prompt, style, model: this.config.imageModel };
  }

  private resolveStyle(value?: string): AiAdStyle {
    if (value && value in AI_AD_STYLES) {
      return value as AiAdStyle;
    }
    return "luxury-studio";
  }

  private async requestImage(
    file: UploadedImage,
    prompt: string,
  ): Promise<Buffer> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const form = new FormData();
      form.append("model", this.config.imageModel);
      form.append("prompt", prompt);
      form.append("size", this.config.imageSize);
      form.append("n", "1");
      form.append(
        "image",
        new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
        "product.png",
      );

      const response = await fetch(`${this.config.baseUrl}/images/edits`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.apiKey}` },
        body: form,
        signal: controller.signal,
      });
      const body = await response.text();
      if (!response.ok) {
        this.logger.error(`AI image HTTP ${response.status}: ${body}`);
        throw new ServiceUnavailableException(
          "تولید تصویر تبلیغاتی ناموفق بود، دوباره تلاش کنید",
        );
      }
      let payload: { data?: Array<{ b64_json?: string }> } | null = null;
      try {
        payload = JSON.parse(body) as { data?: Array<{ b64_json?: string }> };
      } catch {
        payload = null;
      }
      const encoded = payload?.data?.[0]?.b64_json;
      if (!encoded) {
        this.logger.error(`AI image unexpected response: ${body.slice(0, 300)}`);
        throw new ServiceUnavailableException(
          "پاسخ نامعتبر از سرویس هوش مصنوعی دریافت شد",
        );
      }
      return Buffer.from(encoded, "base64");
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      this.logger.error(`AI image request failed: ${String(error)}`);
      throw new ServiceUnavailableException(
        "تولید تصویر تبلیغاتی ناموفق بود، دوباره تلاش کنید",
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

export function assertImage(file?: UploadedImage): UploadedImage {
  if (!file) {
    throw new BadRequestException("فایلی ارسال نشده است");
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
    throw new BadRequestException("فقط تصویر JPG، PNG یا WEBP مجاز است");
  }
  return file;
}
