import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface SmsSendResult {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
}

/**
 * Sends a normal (non-OTP) SMS through a generic HTTP endpoint.
 *
 * The configured endpoint receives `{ to, text, from? }` as JSON and may
 * return a provider message id in `messageId`, `message_id` or `id`.
 * MeliPayamak's simple-send endpoint is compatible with this contract.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly sharedUrl: string;
  private readonly sendUrl: string;
  private readonly sendToken: string;
  private readonly from: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.sharedUrl = config.get<string>("sms.melipayamakSharedUrl") ?? "";
    this.sendUrl = config.get<string>("sms.sendUrl") ?? "";
    this.sendToken = config.get<string>("sms.sendToken") ?? "";
    this.from = config.get<string>("sms.from") ?? "";
    this.timeoutMs = config.get<number>("sms.timeoutMs") ?? 15000;
  }

  get isEnabled(): boolean {
    return Boolean(this.sendUrl);
  }

  get isSharedEnabled(): boolean {
    return Boolean(this.sharedUrl);
  }

  /**
   * Sends a pre-approved template through MeliPayamak's shared-line endpoint.
   *
   * `bodyId` is the approved default-text id; `args` fills its `{0}`, `{1}` …
   * placeholders in order. The endpoint returns a `recId` used to track status.
   */
  async sendShared(
    bodyId: string,
    to: string,
    args: string[],
  ): Promise<SmsSendResult> {
    if (!this.sharedUrl) {
      return { ok: false, error: "MELIPAYAMAK_SHARED_URL تنظیم نشده است" };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(this.sharedUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bodyId: Number(bodyId), to, args }),
        signal: controller.signal,
      });
      const body = await response.text();
      if (!response.ok) {
        this.logger.error(`MeliPayamak shared HTTP ${response.status}: ${body}`);
        return { ok: false, error: `HTTP ${response.status}` };
      }
      let payload: Record<string, unknown> | null = null;
      try {
        payload = JSON.parse(body) as Record<string, unknown>;
      } catch {
        payload = null;
      }
      const recId =
        payload && typeof payload === "object"
          ? String(payload.recId ?? "").trim()
          : "";
      const status =
        payload && typeof payload.status === "string"
          ? payload.status.trim()
          : "";
      if (!recId || /خطا/i.test(status)) {
        this.logger.error(`MeliPayamak shared unexpected response: ${body}`);
        return { ok: false, error: status || "پاسخ نامعتبر از سرویس پیامک" };
      }
      return { ok: true, providerMessageId: recId };
    } catch (error) {
      this.logger.error(`MeliPayamak shared request failed: ${String(error)}`);
      return { ok: false, error: "خطای ارتباط با سرویس پیامک" };
    } finally {
      clearTimeout(timer);
    }
  }

  async send(to: string, text: string): Promise<SmsSendResult> {
    if (!this.sendUrl) {
      return { ok: false, error: "SMS_SEND_URL تنظیم نشده است" };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(this.sendUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(this.sendToken
            ? { Authorization: `Bearer ${this.sendToken}` }
            : {}),
        },
        body: JSON.stringify({
          to,
          text,
          ...(this.from ? { from: this.from } : {}),
        }),
        signal: controller.signal,
      });
      const body = await response.text();
      if (!response.ok) {
        this.logger.error(`SMS HTTP ${response.status}: ${body}`);
        return { ok: false, error: `HTTP ${response.status}` };
      }
      let payload: Record<string, unknown> | null = null;
      try {
        payload = JSON.parse(body) as Record<string, unknown>;
      } catch {
        payload = null;
      }
      const providerMessageId =
        payload && typeof payload === "object"
          ? String(
              payload.messageId ??
                payload.message_id ??
                payload.id ??
                payload.recId ??
                "",
            ) || undefined
          : undefined;
      return { ok: true, providerMessageId };
    } catch (error) {
      this.logger.error(`SMS request failed: ${String(error)}`);
      return { ok: false, error: "خطای ارتباط با سرویس پیامک" };
    } finally {
      clearTimeout(timer);
    }
  }
}
