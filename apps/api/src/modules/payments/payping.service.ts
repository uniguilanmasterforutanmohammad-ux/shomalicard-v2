import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface PaypingCreateInput {
  /** Amount in Toman. */
  amount: number;
  returnUrl: string;
  clientRefId: string;
  payerIdentity?: string;
  payerName?: string;
  description?: string;
}

export interface PaypingCreateResult {
  ok: boolean;
  paymentUrl: string | null;
  paymentCode: string | null;
  message: string;
  raw: unknown;
}

export interface PaypingVerifyInput {
  paymentRefId: string;
  paymentCode: string;
  /** Amount in Toman. */
  amount: number;
}

export interface PaypingVerifyResult {
  ok: boolean;
  alreadyVerified: boolean;
  message: string;
  raw: unknown;
}

export interface PaypingCallback {
  status: number;
  errorCode: string;
  reference: string | null;
  amount: number | null;
  paymentCode: string | null;
  paymentRefId: string | null;
  raw: unknown;
}

interface PaypingEnvelope {
  [key: string]: unknown;
}

/**
 * Thin client for the Payping payment gateway (API v3).
 *
 * Flow:
 *   1. createPayment() -> POST /v3/pay, returns a ready-to-use redirect URL.
 *   2. The gateway POSTs the result back to our returnUrl.
 *   3. verifyPayment() -> POST /v3/pay/verify with the returned ids.
 *
 * Amounts are in Toman. The token is server-side only.
 */
@Injectable()
export class PaypingService {
  private readonly logger = new Logger(PaypingService.name);
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.baseUrl = (
      config.get<string>("payping.baseUrl") ?? "https://api.payping.ir"
    ).replace(/\/+$/, "");
    this.token = config.get<string>("payping.token") ?? "";
    this.timeoutMs = config.get<number>("payping.timeoutMs") ?? 30000;
  }

  get enabled(): boolean {
    return this.token.length > 0;
  }

  async createPayment(input: PaypingCreateInput): Promise<PaypingCreateResult> {
    if (!this.enabled) {
      return {
        ok: false,
        paymentUrl: null,
        paymentCode: null,
        message: "درگاه پرداخت پی‌پینگ تنظیم نشده است",
        raw: null,
      };
    }
    const { status, data } = await this.post("/v3/pay", {
      amount: input.amount,
      returnUrl: input.returnUrl,
      clientRefId: input.clientRefId,
      payerIdentity: input.payerIdentity ?? input.clientRefId,
      payerName: input.payerName ?? "",
      description: input.description ?? "",
    });
    const url = typeof data?.url === "string" ? data.url : null;
    const paymentCode =
      typeof data?.paymentCode === "string" ? data.paymentCode : null;
    if (status === 200 && url) {
      return {
        ok: true,
        paymentUrl: url,
        paymentCode,
        message: "درگاه پرداخت آماده است",
        raw: data,
      };
    }
    const message = this.extractMessage(data) || `خطای درگاه پرداخت (${status})`;
    this.logger.warn(`Payping create failed (${status}): ${message}`);
    return {
      ok: false,
      paymentUrl: null,
      paymentCode,
      message,
      raw: data,
    };
  }

  async verifyPayment(input: PaypingVerifyInput): Promise<PaypingVerifyResult> {
    if (!this.enabled) {
      return {
        ok: false,
        alreadyVerified: false,
        message: "درگاه پرداخت پی‌پینگ تنظیم نشده است",
        raw: null,
      };
    }
    const { status, data } = await this.post("/v3/pay/verify", {
      paymentRefId: input.paymentRefId,
      paymentCode: input.paymentCode,
      amount: input.amount,
    });
    if (status === 200) {
      return {
        ok: true,
        alreadyVerified: false,
        message: "پرداخت تایید شد",
        raw: data,
      };
    }
    const meta = data?.metaData as { code?: number } | undefined;
    if (status === 409 && meta?.code === 110) {
      return {
        ok: true,
        alreadyVerified: true,
        message: "این تراکنش قبلاً تایید شده است",
        raw: data,
      };
    }
    const message =
      this.extractMessage(data) ||
      (status === 202 || status === 502
        ? "تایید پرداخت در حال پردازش است؛ لطفاً دوباره تلاش کنید"
        : `تایید پرداخت ناموفق بود (${status})`);
    this.logger.warn(`Payping verify failed (${status}): ${message}`);
    return { ok: false, alreadyVerified: false, message, raw: data };
  }

  /**
   * Normalizes the form/query payload Payping sends to the return URL.
   * `data` is a JSON string in the official v3 flow.
   */
  parseCallback(
    payload?: Record<string, unknown> | null,
  ): PaypingCallback {
    const source = payload ?? {};
    const rawStatus = source.status;
    const status =
      typeof rawStatus === "number"
        ? rawStatus
        : Number.parseInt(String(rawStatus ?? "0"), 10) || 0;
    const errorCode = String(source.errorCode ?? "");
    const rawData =
      typeof source.data === "string"
        ? this.safeJson(source.data)
        : source.data;
    const data =
      rawData && typeof rawData === "object"
        ? (rawData as Record<string, unknown>)
        : {};
    const amountValue = data.amount ?? source.amount;
    const amount =
      typeof amountValue === "number"
        ? amountValue
        : Number.parseInt(String(amountValue ?? ""), 10) || null;
    return {
      status,
      errorCode,
      reference: this.asString(data.clientRefId ?? source.clientRefId),
      amount,
      paymentCode: this.asString(data.paymentCode ?? source.paymentCode),
      paymentRefId: this.asString(
        data.paymentRefId ?? source.paymentRefId ?? data.refId,
      ),
      raw: rawData ?? source,
    };
  }

  private async post(
    path: string,
    body: Record<string, unknown>,
  ): Promise<{ status: number; data: PaypingEnvelope | null }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      const data = text ? this.safeJson(text) : null;
      return { status: response.status, data };
    } catch (error) {
      this.logger.warn(
        `Payping ${path} call failed: ${(error as Error).message}`,
      );
      return { status: 0, data: null };
    } finally {
      clearTimeout(timer);
    }
  }

  private safeJson(text: string): PaypingEnvelope | null {
    try {
      const parsed = JSON.parse(text) as unknown;
      return parsed && typeof parsed === "object"
        ? (parsed as PaypingEnvelope)
        : null;
    } catch {
      return null;
    }
  }

  private extractMessage(data: PaypingEnvelope | null): string {
    if (!data) {
      return "";
    }
    const meta = data.metaData as
      | { errors?: Array<{ message?: string }> }
      | undefined;
    const errors = meta?.errors
      ?.map((item) => item.message)
      .filter((item): item is string => Boolean(item));
    if (errors && errors.length > 0) {
      return errors.join("، ");
    }
    const message = data.message ?? data.error ?? data.detail ?? data.title;
    if (typeof message === "string") {
      return message;
    }
    if (Array.isArray(message)) {
      return message.map((item) => String(item)).join("، ");
    }
    return "";
  }

  private asString(value: unknown): string | null {
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
    if (typeof value === "number") {
      return String(value);
    }
    return null;
  }
}
