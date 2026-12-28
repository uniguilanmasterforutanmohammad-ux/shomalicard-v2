import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MailService } from "../../common/mail/mail.service";
import { BaleOtpResult, BaleService } from "../bale/bale.service";
import {
  buildMelipayamakOtpPayload,
  extractOtpCode,
} from "./otp-delivery.helpers";

export type OtpChannel = "sms" | "bale" | "email";

@Injectable()
export class OtpDeliveryService {
  private readonly logger = new Logger(OtpDeliveryService.name);
  private readonly melipayamakOtpUrl: string;
  private readonly melipayamakOtpWith: string;
  private readonly timeoutMs: number;

  constructor(
    config: ConfigService,
    private readonly bale: BaleService,
    private readonly mail: MailService,
  ) {
    this.melipayamakOtpUrl =
      config.get<string>("sms.melipayamakOtpUrl") ?? "";
    this.melipayamakOtpWith =
      config.get<string>("sms.melipayamakOtpWith") ?? "";
    this.timeoutMs = config.get<number>("sms.timeoutMs") ?? 15000;
  }

  get smsConfigured(): boolean {
    return Boolean(this.melipayamakOtpUrl);
  }

  get emailConfigured(): boolean {
    return this.mail.isEnabled;
  }

  /**
   * Requests a one-time code from MeliPayamak's ready-made OTP endpoint.
   * The provider generates the code, sends it by SMS and returns it so we can
   * store its hash for verification.
   */
  async sendSmsOtp(phone: string, withId?: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const requestBody = buildMelipayamakOtpPayload(
        phone,
        withId ?? this.melipayamakOtpWith,
      );
      const response = await fetch(this.melipayamakOtpUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      const body = await response.text();
      if (!response.ok) {
        this.logger.error(`MeliPayamak HTTP ${response.status}: ${body}`);
        throw new ServiceUnavailableException(
          "ارسال پیامک ناموفق بود، دوباره تلاش کنید",
        );
      }
      let payload: unknown = null;
      try {
        payload = JSON.parse(body);
      } catch {
        payload = null;
      }
      const code = extractOtpCode(payload);
      if (!code) {
        const status =
          payload && typeof payload === "object"
            ? String((payload as Record<string, unknown>).status ?? "").trim()
            : "";
        const creditHint =
          status.includes("ارسال نشده")
            ? " (possible cause: insufficient MeliPayamak credit or disabled OTP service)"
            : "";
        this.logger.error(
          `MeliPayamak OTP failed: status=${status || "-"} body=${body}${creditHint}`,
        );
        throw new ServiceUnavailableException(
          status
            ? "ارسال پیامک ناموفق بود، دوباره تلاش کنید"
            : "پاسخ نامعتبر از سرویس پیامک دریافت شد",
        );
      }
      return code;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      this.logger.error(`MeliPayamak request failed: ${String(error)}`);
      throw new ServiceUnavailableException(
        "ارسال پیامک ناموفق بود، دوباره تلاش کنید",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Sends the code through Bale's Safir service. Safir delivers directly to
   * the phone number when it belongs to a Bale user; otherwise it reports
   * `NotBaleUser` and we silently fall back to SMS only.
   */
  async sendBaleOtp(phone: string, code: string): Promise<BaleOtpResult> {
    return this.bale.sendOtp(phone, code);
  }

  /**
   * Sends the code to an email address through the configured SMTP account.
   * Unlike SMS, the code is generated locally and passed in.
   */
  async sendEmailOtp(email: string, code: string): Promise<void> {
    await this.mail.sendOtp(email, code);
  }
}
