export interface MinioConfig {
  endPoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
  bucket: string;
  publicUrl: string;
}

export interface SmsConfig {
  melipayamakOtpUrl: string;
  /** Optional MeliPayamak OTP record id sent as `with` (non-first record). */
  melipayamakOtpWith: string;
  /** MeliPayamak shared-line send URL (includes your account token in the path). */
  melipayamakSharedUrl: string;
  /** Generic HTTP endpoint that accepts `{ to, text }` for normal SMS. */
  sendUrl: string;
  /** Optional bearer token for `sendUrl`. */
  sendToken: string;
  /** Optional sender line passed to the provider as `from`. */
  from: string;
  timeoutMs: number;
}

export interface AiConfig {
  /** True when an API key is present. */
  enabled: boolean;
  apiKey: string;
  /** OpenAI-compatible base URL, e.g. https://api.openai.com/v1 */
  baseUrl: string;
  imageModel: string;
  imageSize: string;
  timeoutMs: number;
}

export interface ChabokanAiConfig {
  enabled: boolean;
  apiKey: string;
  baseUrl: string;
  defaultModel: string;
  timeoutMs: number;
}

export interface BaleConfig {
  enabled: boolean;
  apiAccessKey: string;
  botId: string;
  safirUrl: string;
  timeoutMs: number;
}

export interface MailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
  fromName: string;
}

export interface DeliveryConfig {
  /** Public base URL of this deployment, used to build inbound webhook URLs. */
  publicBaseUrl: string;
  /** Default Rahyab API base URL for new store integrations. */
  rahyabBaseUrl: string;
  /** Rahyab partner API base URL used for one-click store provisioning. */
  partnerBaseUrl: string;
  /** Platform-level partner key; empty disables one-click provisioning. */
  partnerKey: string;
}

export interface InquiryConfig {
  /** API.IR base URL (e.g. https://s.api.ir). */
  apiirBaseUrl: string;
  /** API.IR bearer token. */
  apiirToken: string;
  /** Zohal base URL (e.g. https://service.zohal.io). */
  zohalBaseUrl: string;
  /** Zohal bearer token. */
  zohalToken: string;
  /** Outbound HTTP timeout for inquiry calls. */
  timeoutMs: number;
  /**
   * `live` performs real (paid) provider calls. `simulate` returns synthetic
   * success so the whole flow can be tested without spending money.
   */
  mode: "live" | "simulate";
}

export interface PaypingConfig {
  /** Payping payment API base URL (e.g. https://api.payping.ir). */
  baseUrl: string;
  /** Payping bearer token from the merchant panel. */
  token: string;
  /** Public base URL used to build the gateway callback URL. */
  publicBaseUrl: string;
  /** Web origin used to redirect the browser after the callback. */
  webBaseUrl: string;
  /** Outbound HTTP timeout for Payping calls. */
  timeoutMs: number;
  /** Payping OAuth application credentials (optional, not used by payments). */
  oauth: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
}

export interface AppConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  redisUrl: string;
  otpDevMode: boolean;
  jwt: { secret: string; expiresIn: string };
  auth: {
    refreshSecret: string;
    accessTtlSeconds: number;
    refreshTtlSeconds: number;
    cookieSecure: boolean;
    cookieDomain?: string;
    appOrigins: string[];
    otpPepper: string;
    otpRate: {
      requestPhoneLimit: number;
      requestIpLimit: number;
      verifyIpLimit: number;
      windowSeconds: number;
    };
  };
  minio: MinioConfig;
  sms: SmsConfig;
  ai: AiConfig;
  chabokanAi: ChabokanAiConfig;
  bale: BaleConfig;
  mail: MailConfig;
  security: { secretsKey: string };
  neshan: { apiKey: string; baseUrl: string; timeoutMs: number };
  delivery: DeliveryConfig;
  inquiry: InquiryConfig;
  payping: PaypingConfig;
}

function isProduction(): boolean {
  return (process.env.NODE_ENV ?? "development") === "production";
}

/**
 * Security best practice (OWASP/Express hardening): never silently fall back to
 * a well-known default secret in production. Fail fast at boot instead of
 * shipping `change-me`-style credentials. Non-production keeps the convenient
 * default so local development still starts without a full `.env`.
 */
function secretOrFallback(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  if (value) {
    return value;
  }
  if (isProduction()) {
    throw new Error(`${name} must be set when NODE_ENV=production`);
  }
  return fallback;
}

/**
 * Inquiry providers can run in `simulate` mode (synthetic success) to test the
 * whole flow without spending money. In production that path could mark orders
 * as paid without a real payment, so it MUST NOT be reachable there.
 */
function resolveInquiryMode(): "live" | "simulate" {
  if (process.env.INQUIRY_MODE === "live") {
    return "live";
  }
  if (isProduction()) {
    throw new Error(
      "INQUIRY_MODE must be 'live' when NODE_ENV=production (simulate would mark orders paid without a real payment)",
    );
  }
  return "simulate";
}

/**
 * Returning the OTP code in the response (`OTP_DEV_MODE`) is a login bypass, so
 * it MUST never be enabled in production.
 */
function resolveOtpDevMode(): boolean {
  const requested = process.env.OTP_DEV_MODE === "true";
  if (requested && isProduction()) {
    throw new Error("OTP_DEV_MODE must be false when NODE_ENV=production");
  }
  return requested || !isProduction();
}

export default (): AppConfig => {
  const jwtSecret =
    process.env.JWT_ACCESS_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    secretOrFallback("JWT_ACCESS_SECRET", "change-me");
  const baleApiAccessKey =
    process.env.BALE_API_ACCESS_KEY ??
    process.env.BALE_API_SHOMALICARDBOT ??
    "";
  const baleBotId = process.env.BALE_BOT_ID ?? process.env.BOT_ID ?? "";
  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    port: Number.parseInt(process.env.API_PORT ?? "4000", 10),
    databaseUrl: process.env.DATABASE_URL ?? "",
    redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
    otpDevMode: resolveOtpDevMode(),
    jwt: {
      secret: process.env.JWT_ACCESS_SECRET ?? jwtSecret,
      expiresIn: process.env.JWT_EXPIRES_IN ?? "15m",
    },
    auth: {
      refreshSecret: secretOrFallback(
        "JWT_REFRESH_SECRET",
        `${jwtSecret}:refresh`,
      ),
      accessTtlSeconds: Number.parseInt(
        process.env.JWT_ACCESS_TTL_SECONDS ?? "900",
        10,
      ),
      refreshTtlSeconds: Number.parseInt(
        process.env.JWT_REFRESH_TTL_SECONDS ?? "2592000",
        10,
      ),
      cookieSecure: process.env.AUTH_COOKIE_SECURE === "true",
      cookieDomain: process.env.AUTH_COOKIE_DOMAIN || undefined,
      appOrigins: (
        process.env.APP_ORIGIN ??
        "http://localhost:3000,http://localhost,http://127.0.0.1:3000,http://127.0.0.1"
      )
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
      otpPepper: secretOrFallback("OTP_PEPPER", jwtSecret),
      otpRate: {
        requestPhoneLimit: Number.parseInt(
          process.env.OTP_REQUEST_PHONE_LIMIT ?? "10",
          10,
        ),
        requestIpLimit: Number.parseInt(
          process.env.OTP_REQUEST_IP_LIMIT ?? "60",
          10,
        ),
        verifyIpLimit: Number.parseInt(
          process.env.OTP_VERIFY_IP_LIMIT ?? "60",
          10,
        ),
        windowSeconds: Number.parseInt(
          process.env.OTP_RATE_WINDOW_SECONDS ?? "600",
          10,
        ),
      },
    },
    minio: {
      endPoint: process.env.MINIO_ENDPOINT ?? "localhost",
      port: Number.parseInt(process.env.MINIO_PORT ?? "9000", 10),
      useSSL: process.env.MINIO_USE_SSL === "true",
      accessKey: process.env.MINIO_ROOT_USER ?? "minioadmin",
      secretKey: secretOrFallback("MINIO_ROOT_PASSWORD", "minioadmin"),
      bucket: process.env.MINIO_BUCKET ?? "shomalicard",
      publicUrl: process.env.MINIO_PUBLIC_URL ?? "http://localhost:9000",
    },
    sms: {
      melipayamakOtpUrl: process.env.MELIPAYAMAK_OTP_URL ?? "",
      melipayamakOtpWith: process.env.MELIPAYAMAK_OTP_WITH ?? "",
      melipayamakSharedUrl: process.env.MELIPAYAMAK_SHARED_URL ?? "",
      sendUrl:
        process.env.SMS_SEND_URL ??
        process.env.MELIPAYAMAK_SEND_URL ??
        "",
      sendToken:
        process.env.SMS_SEND_TOKEN ??
        process.env.MELIPAYAMAK_SEND_TOKEN ??
        "",
      from: process.env.SMS_FROM ?? "",
      timeoutMs: Number.parseInt(process.env.SMS_TIMEOUT_MS ?? "15000", 10),
    },
    ai: {
      enabled: Boolean(process.env.OPENAI_API_KEY),
      apiKey: process.env.OPENAI_API_KEY ?? "",
      baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
      imageModel: process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-1",
      imageSize: process.env.OPENAI_IMAGE_SIZE ?? "1024x1024",
      timeoutMs: Number.parseInt(process.env.OPENAI_TIMEOUT_MS ?? "120000", 10),
    },
    chabokanAi: {
      enabled: Boolean((process.env.CHABOKAN_AI_API_KEY ?? "").trim()),
      apiKey: (process.env.CHABOKAN_AI_API_KEY ?? "").trim(),
      baseUrl: (
        process.env.CHABOKAN_AI_BASE_URL ?? "https://ai.chabokan.net/v1"
      ).trim(),
      defaultModel: (
        process.env.CHABOKAN_AI_MODEL ??
        "deepseek/deepseek-v4.1-flash-1214"
      ).trim(),
      timeoutMs: Number.parseInt(
        process.env.CHABOKAN_AI_TIMEOUT_MS ?? "120000",
        10,
      ),
    },
    bale: {
      enabled:
        process.env.BALE_ENABLED === "true" ||
        (Boolean(baleApiAccessKey) && Boolean(baleBotId)),
      apiAccessKey: baleApiAccessKey,
      botId: baleBotId,
      safirUrl:
        process.env.BALE_SAFIR_URL ??
        "https://safir.bale.ai/api/v3/send_message",
      timeoutMs: Number.parseInt(process.env.BALE_TIMEOUT_MS ?? "15000", 10),
    },
    mail: {
      host: process.env.MAIL_HOST ?? "",
      port: Number.parseInt(process.env.MAIL_PORT ?? "587", 10),
      secure: process.env.MAIL_SECURE === "true",
      user: process.env.MAIL_USER ?? "",
      password: process.env.MAIL_PASSWORD ?? "",
      from: process.env.MAIL_FROM ?? process.env.MAIL_USER ?? "",
      fromName: process.env.MAIL_FROM_NAME ?? "شمالی‌کارت",
    },
    security: {
      secretsKey: process.env.SECRETS_KEY ?? "",
    },
    neshan: {
      apiKey: (process.env.NESHAN_API_KEY ?? "").trim(),
      baseUrl: (process.env.NESHAN_BASE_URL ?? "https://api.neshan.org").trim(),
      timeoutMs: Number.parseInt(process.env.NESHAN_TIMEOUT_MS ?? "8000", 10),
    },
    delivery: {
      publicBaseUrl: (
        process.env.PUBLIC_BASE_URL ??
        (process.env.APP_ORIGIN ?? "https://shomalicard.ir").split(",")[0] ??
        "https://shomalicard.ir"
      ).trim(),
      rahyabBaseUrl:
        process.env.RAHYAB_BASE_URL ??
        "https://delivery.shomalicard.ir/api/v1",
      partnerBaseUrl: (
        process.env.RAHYAB_PARTNER_URL ??
        process.env.RAHYAB_BASE_URL ??
        "https://delivery.shomalicard.ir/api/v1"
      ).trim(),
      partnerKey: (process.env.RAHYAB_PARTNER_KEY ?? "").trim(),
    },
    inquiry: {
      apiirBaseUrl: (process.env.APIIR_BASE_URL ?? "https://s.api.ir").trim(),
      apiirToken: (
        process.env.APIIR_TOKEN ??
        process.env["API_KEY_API.IR"] ??
        ""
      ).trim(),
      zohalBaseUrl: (
        process.env.ZOHAL_BASE_URL ?? "https://service.zohal.io"
      ).trim(),
      zohalToken: (process.env.ZOHAL_TOKEN ?? "").trim(),
      timeoutMs: Number.parseInt(process.env.INQUIRY_TIMEOUT_MS ?? "30000", 10),
      mode: resolveInquiryMode(),
    },
    payping: {
      baseUrl: (process.env.PAYPING_BASE_URL ?? "https://api.payping.ir").trim(),
      token: (process.env.PAYPING_TOKEN ?? "").trim(),
      publicBaseUrl: (
        process.env.PUBLIC_BASE_URL ??
        (process.env.APP_ORIGIN ?? "https://shomalicard.ir").split(",")[0] ??
        "https://shomalicard.ir"
      )
        .trim()
        .replace(/\/+$/, ""),
      webBaseUrl: (
        (process.env.APP_ORIGIN ?? "https://shomalicard.ir").split(",")[0] ??
        "https://shomalicard.ir"
      )
        .trim()
        .replace(/\/+$/, ""),
      timeoutMs: Number.parseInt(process.env.PAYPING_TIMEOUT_MS ?? "30000", 10),
      oauth: {
        clientId: (process.env.PAYPING_OAUTH_CLIENT_ID ?? "").trim(),
        clientSecret: (process.env.PAYPING_OAUTH_CLIENT_SECRET ?? "").trim(),
        redirectUri: (process.env.PAYPING_OAUTH_REDIRECT_URI ?? "").trim(),
      },
    },
  };
};
