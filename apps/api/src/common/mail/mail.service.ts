import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport, type Transporter } from "nodemailer";

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;
  private readonly fromName: string;

  constructor(config: ConfigService) {
    const host = config.get<string>("mail.host") ?? "";
    const port = config.get<number>("mail.port") ?? 587;
    const secure = config.get<boolean>("mail.secure") === true;
    const user = config.get<string>("mail.user") ?? "";
    const password = config.get<string>("mail.password") ?? "";
    this.from = config.get<string>("mail.from") ?? user;
    this.fromName = config.get<string>("mail.fromName") ?? "شمالی‌کارت";

    this.transporter =
      host && user && password
        ? createTransport({
            host,
            port,
            secure,
            auth: { user, pass: password },
          })
        : null;
  }

  get isEnabled(): boolean {
    return this.transporter !== null;
  }

  async sendOtp(to: string, code: string): Promise<void> {
    if (!this.transporter) {
      throw new ServiceUnavailableException(
        "سرویس ایمیل در دسترس نیست",
      );
    }
    try {
      await this.transporter.sendMail({
        from: `"${this.fromName}" <${this.from}>`,
        to,
        subject: "کد ورود شما به شمالی‌کارت",
        text: `کد ورود شما: ${code}\nاین کد ۲ دقیقه اعتبار دارد.`,
        html: [
          '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.9">',
          `<p>کد ورود شما به شمالی‌کارت:</p>`,
          `<p style="font-size:24px;font-weight:bold;letter-spacing:6px">${code}</p>`,
          `<p style="color:#666">این کد ۲ دقیقه اعتبار دارد. اگر شما درخواست نداده‌اید، این ایمیل را نادیده بگیرید.</p>`,
          "</div>",
        ].join(""),
      });
    } catch (error) {
      this.logger.error(`Email send failed: ${String(error)}`);
      throw new ServiceUnavailableException(
        "ارسال ایمیل ناموفق بود، دوباره تلاش کنید",
      );
    }
  }

  /** Sends an admin-authored notification email. */
  async sendMessage(to: string, subject: string, body: string): Promise<void> {
    if (!this.transporter) {
      throw new ServiceUnavailableException("سرویس ایمیل در دسترس نیست");
    }
    try {
      await this.transporter.sendMail({
        from: `"${this.fromName}" <${this.from}>`,
        to,
        subject,
        text: body,
        html: [
          '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.9">',
          body
            .split("\n")
            .map((line) => `<p>${escapeHtml(line)}</p>`)
            .join(""),
          "</div>",
        ].join(""),
      });
    } catch (error) {
      this.logger.error(`Email send failed: ${String(error)}`);
      throw new ServiceUnavailableException(
        "ارسال ایمیل ناموفق بود، دوباره تلاش کنید",
      );
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
