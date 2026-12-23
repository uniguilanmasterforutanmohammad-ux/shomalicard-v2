import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";

const BALE_NOT_USER_CODE = 17;

export interface BaleOtpResult {
  sent: boolean;
  notBaleUser: boolean;
}

interface SafirErrorInfo {
  phone_number?: string;
  code?: number;
  description?: string;
}

interface SafirResponse {
  message_id?: string;
  error_data?: SafirErrorInfo[] | null;
}

/**
 * Sends messages through Bale's Safir service, which delivers directly to a
 * phone number (no chat linking required). API docs: https://docs.bale.ai/safir
 */
@Injectable()
export class BaleService {
  private readonly logger = new Logger(BaleService.name);
  private readonly enabled: boolean;
  private readonly apiAccessKey: string;
  private readonly botId: string;
  private readonly safirUrl: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.enabled = config.get<boolean>("bale.enabled") === true;
    this.apiAccessKey = config.get<string>("bale.apiAccessKey") ?? "";
    this.botId = config.get<string>("bale.botId") ?? "";
    this.safirUrl =
      config.get<string>("bale.safirUrl") ??
      "https://safir.bale.ai/api/v3/send_message";
    this.timeoutMs = config.get<number>("bale.timeoutMs") ?? 15000;
  }

  get isEnabled(): boolean {
    return (
      this.enabled && Boolean(this.apiAccessKey) && Boolean(this.botId)
    );
  }

  async sendOtp(phone: string, code: string): Promise<BaleOtpResult> {
    if (!this.isEnabled) {
      return { sent: false, notBaleUser: false };
    }

    const phoneNumber = toSafirPhone(phone);
    if (!phoneNumber) {
      return { sent: false, notBaleUser: false };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(this.safirUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-access-key": this.apiAccessKey,
        },
        body: JSON.stringify({
          request_id: randomUUID(),
          bot_id: Number(this.botId),
          phone_number: phoneNumber,
          message_data: { otp_message: { otp: code } },
        }),
        signal: controller.signal,
      });
      const body = await response.text();
      let payload: SafirResponse | null = null;
      try {
        payload = JSON.parse(body) as SafirResponse;
      } catch {
        payload = null;
      }

      const errors = payload?.error_data ?? [];
      if (response.ok && payload?.message_id && errors.length === 0) {
        return { sent: true, notBaleUser: false };
      }

      const notBaleUser = errors.some(
        (error) => error.code === BALE_NOT_USER_CODE,
      );
      if (notBaleUser) {
        this.logger.debug(`Bale: ${phoneNumber} is not a Bale user`);
      } else {
        this.logger.warn(`Bale send failed (${response.status}): ${body}`);
      }
      return { sent: false, notBaleUser };
    } catch (error) {
      this.logger.warn(`Bale request error: ${String(error)}`);
      return { sent: false, notBaleUser: false };
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Converts canonical `09xxxxxxxxx` to Safir's required `989xxxxxxxxx`. */
function toSafirPhone(phone: string): string | null {
  return /^09\d{9}$/.test(phone) ? `98${phone.slice(1)}` : null;
}
