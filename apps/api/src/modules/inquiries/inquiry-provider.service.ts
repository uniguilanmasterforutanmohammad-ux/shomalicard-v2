import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

interface ApiIrEnvelope<T> {
  success: boolean;
  code: number;
  message: string | null;
  data: T | null;
}

export interface IdentityResult {
  ok: boolean;
  message: string;
  firstName: string | null;
  lastName: string | null;
  gender: number | null;
  alive: boolean | null;
  raw: unknown;
}

export interface MatchResult {
  ok: boolean;
  message: string;
  matched: boolean;
  raw: unknown;
}

export interface IbanResult {
  ok: boolean;
  message: string;
  iban: string | null;
  bankName: string | null;
  accountHolder: string | null;
  raw: unknown;
}

export interface LicenseResult {
  ok: boolean;
  message: string;
  valid: boolean;
  raw: unknown;
}

/**
 * Thin client for the inquiry providers. Identity, Shahkar and card inquiries
 * are all served by API.IR here (PersonInfo / Shahkar / CardMatch / CardToIban).
 *
 * In `simulate` mode no external call is made and a synthetic success is
 * returned, so the whole flow can be exercised without spending money. Set
 * INQUIRY_MODE=live to perform real (paid) inquiries.
 */
@Injectable()
export class InquiryProviderService {
  private readonly logger = new Logger(InquiryProviderService.name);
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly timeoutMs: number;
  private readonly mode: "live" | "simulate";

  constructor(config: ConfigService) {
    this.baseUrl = config.get<string>("inquiry.apiirBaseUrl") ?? "https://s.api.ir";
    this.token = config.get<string>("inquiry.apiirToken") ?? "";
    this.timeoutMs = config.get<number>("inquiry.timeoutMs") ?? 30000;
    this.mode = config.get<"live" | "simulate">("inquiry.mode") ?? "simulate";
  }

  get isLive(): boolean {
    return this.mode === "live" && this.token.length > 0;
  }

  get modeLabel(): "live" | "simulate" {
    return this.mode;
  }

  async runIdentity(
    nationalCode: string,
    birthDate: string,
  ): Promise<IdentityResult> {
    if (!this.isLive) {
      return {
        ok: true,
        message: "استعلام هویتی (حالت آزمایشی)",
        firstName: null,
        lastName: null,
        gender: null,
        alive: true,
        raw: { simulated: true },
      };
    }
    const res = await this.call<{
      nationalCode?: string | null;
      firstName?: string | null;
      lastName?: string | null;
      gender?: number | null;
      alive?: boolean | null;
    }>("PersonInfo", { nationalCode, birthDate });
    if (!res.success || !res.data) {
      return {
        ok: false,
        message: res.message || "استعلام هویتی ناموفق بود",
        firstName: null,
        lastName: null,
        gender: null,
        alive: null,
        raw: res,
      };
    }
    const alive = res.data.alive ?? true;
    return {
      ok: alive !== false,
      message: alive === false ? "این کد ملی فعال نیست" : "استعلام هویتی موفق",
      firstName: res.data.firstName ?? null,
      lastName: res.data.lastName ?? null,
      gender: res.data.gender ?? null,
      alive,
      raw: res,
    };
  }

  async runShahkar(nationalCode: string, mobile: string): Promise<MatchResult> {
    if (!this.isLive) {
      return {
        ok: true,
        message: "شاهکار (حالت آزمایشی)",
        matched: true,
        raw: { simulated: true },
      };
    }
    const res = await this.call<boolean>("Shahkar", {
      nationalCode,
      mobile,
      isCompany: false,
    });
    const matched = res.success && res.data === true;
    return {
      ok: matched,
      message: matched
        ? "شماره موبایل با کد ملی تطابق دارد"
        : res.message || "شماره موبایل با کد ملی تطابق ندارد",
      matched,
      raw: res,
    };
  }

  async runCardMatch(
    nationalCode: string,
    birthDate: string,
    cardNumber: string,
  ): Promise<MatchResult> {
    if (!this.isLive) {
      return {
        ok: true,
        message: "تطابق کارت (حالت آزمایشی)",
        matched: true,
        raw: { simulated: true },
      };
    }
    const res = await this.call<boolean>("CardMatch", {
      nationalCode,
      birthDate,
      cardNumber,
    });
    const matched = res.success && res.data === true;
    return {
      ok: matched,
      message: matched
        ? "شماره کارت با کد ملی تطابق دارد"
        : res.message || "شماره کارت با کد ملی تطابق ندارد",
      matched,
      raw: res,
    };
  }

  async runCardToIban(cardNumber: string): Promise<IbanResult> {
    if (!this.isLive) {
      const digits = cardNumber.replace(/\D/g, "").slice(-10);
      return {
        ok: true,
        message: "تبدیل کارت به شبا (حالت آزمایشی)",
        iban: `IR${digits.padStart(24, "0")}`,
        bankName: "بانک آزمایشی",
        accountHolder: null,
        raw: { simulated: true },
      };
    }
    const res = await this.call<{
      name?: string | null;
      iban?: string | null;
      bankName?: string | null;
    }>("CardToIban", { cardNumber });
    if (!res.success || !res.data?.iban) {
      return {
        ok: false,
        message: res.message || "تبدیل کارت به شبا ناموفق بود",
        iban: null,
        bankName: null,
        accountHolder: null,
        raw: res,
      };
    }
    return {
      ok: true,
      message: "شبا با موفقیت استخراج شد",
      iban: res.data.iban,
      bankName: res.data.bankName ?? null,
      accountHolder: res.data.name ?? null,
      raw: res,
    };
  }

  async runLicense(trackingCode: string): Promise<LicenseResult> {
    if (!this.isLive) {
      return {
        ok: true,
        message: "استعلام مجوز شغلی (حالت آزمایشی)",
        valid: true,
        raw: { simulated: true },
      };
    }
    const res = await this.call<unknown>("License", { trackingCode });
    const valid =
      res.success && res.data !== null && res.data !== undefined && res.data !== false;
    return {
      ok: valid,
      message: valid
        ? "مجوز شغلی معتبر است"
        : res.message || "مجوز شغلی معتبر نیست",
      valid,
      raw: res,
    };
  }

  private async call<T>(
    service: string,
    body: Record<string, unknown>,
  ): Promise<ApiIrEnvelope<T>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}/api/sw1/${service}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const json = (await response.json()) as ApiIrEnvelope<T>;
      return json;
    } catch (error) {
      this.logger.warn(
        `API.IR ${service} call failed: ${(error as Error).message}`,
      );
      return {
        success: false,
        code: 0,
        message: "خطای ارتباط با سرویس استعلام",
        data: null,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
