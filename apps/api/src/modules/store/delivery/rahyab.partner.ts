/**
 * Client for Rahyab's partner provisioning API.
 *
 * This is the server-to-server "connect my store" flow: Shomalicard asks Rahyab
 * to create (or return) the business, issue an API key with the delivery scopes
 * and register the per-store webhook endpoint. Rahyab returns the secrets once;
 * we encrypt and persist them in `store_delivery_settings`.
 *
 * Contract: `docs/rahyab-interop-contract.md` §10.
 */

export interface RahyabPartnerConfig {
  /** e.g. https://delivery.shomalicard.ir/api/v1 */
  baseUrl: string;
  partnerKey: string;
}

export interface ProvisionBusinessInput {
  externalRef: string;
  name: string;
  phone: string;
  email?: string;
  webhookUrl: string;
  events: string[];
  scopes: string[];
}

export interface ProvisionedApiKey {
  key: string;
  signingSecret: string;
  keyPrefix?: string;
}

export interface ProvisionedWebhook {
  id?: string;
  secret: string;
}

export interface ProvisionBusinessResult {
  businessId: string;
  status?: string;
  alreadyProvisioned?: boolean;
  /** True when Rahyab adopted an existing business instead of creating one. */
  adopted?: boolean;
  apiKey?: ProvisionedApiKey | null;
  webhook?: ProvisionedWebhook | null;
}

export interface RotatedKeyResult {
  /** Rahyab returns the new key nested under `apiKey`; older shapes are flat. */
  apiKey?: ProvisionedApiKey | null;
  key?: string;
  signingSecret?: string;
  keyPrefix?: string;
}

export interface RotatedWebhookSecretResult {
  secret: string;
}

/** Scopes every store integration needs. */
export const RAHYAB_SCOPES = [
  "orders:read",
  "orders:write",
  "tracking:read",
  "cities:read",
  "pricing:read",
] as const;

/** Webhook events we want to receive for a store. */
export const RAHYAB_WEBHOOK_EVENTS = [
  "order.created",
  "order.assigned",
  "order.picked_up",
  "order.delivered",
  "order.canceled",
  "order.failed",
] as const;

const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAY_MS = 400;

export class RahyabPartnerError extends Error {
  readonly status?: number;
  /** Machine-readable provider code, e.g. `PARTNER_REF_CONFLICT`. */
  readonly code?: string;
  readonly details?: unknown;

  constructor(
    message: string,
    status?: number,
    code?: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "RahyabPartnerError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface PartnerErrorBody {
  message?: unknown;
  error?: unknown;
  code?: unknown;
}

function describeError(status: number, payload: PartnerErrorBody | string): string {
  if (typeof payload === "string") {
    return payload.slice(0, 300);
  }
  const message =
    typeof payload.message === "string"
      ? payload.message
      : Array.isArray(payload.message)
        ? payload.message.join("، ")
        : typeof payload.error === "string"
          ? payload.error
          : null;
  return message ? `${status} — ${message}` : `خطای رهیاب (${status})`;
}

function unwrap(payload: unknown): unknown {
  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    "data" in payload
  ) {
    return (payload as { data: unknown }).data;
  }
  return payload;
}

async function partnerRequest<T>(
  config: RahyabPartnerConfig,
  method: "POST" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const base = config.baseUrl.trim().replace(/\/+$/, "");
  const url = `${base}${path}`;
  const rawBody = body === undefined ? "" : JSON.stringify(body);

  // Provisioning is idempotent by `externalRef`, so a single retry on transient
  // edge/CDN failures is safe.
  const maxAttempts = 2;
  let lastError: RahyabPartnerError | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Partner-Key": config.partnerKey,
      Authorization: `Bearer ${config.partnerKey}`,
    };
    if (rawBody) {
      headers["Content-Type"] = "application/json";
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: rawBody || undefined,
        signal: AbortSignal.timeout(20_000),
      });
    } catch (error) {
      lastError = new RahyabPartnerError(
        `اتصال به رهیاب برقرار نشد: ${(error as Error).message}`,
      );
      continue;
    }

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (response.ok) {
      return unwrap(payload) as T;
    }

    const errorBody =
      payload && typeof payload === "object"
        ? (payload as PartnerErrorBody)
        : undefined;
    lastError = new RahyabPartnerError(
      describeError(response.status, payload as PartnerErrorBody | string),
      response.status,
      typeof errorBody?.code === "string" ? errorBody.code : undefined,
      payload,
    );
    if (RETRYABLE_STATUSES.has(response.status)) {
      continue;
    }
    throw lastError;
  }

  throw lastError ?? new RahyabPartnerError("اتصال به رهیاب برقرار نشد");
}

export function provisionBusiness(
  config: RahyabPartnerConfig,
  input: ProvisionBusinessInput,
): Promise<ProvisionBusinessResult> {
  return partnerRequest<ProvisionBusinessResult>(
    config,
    "POST",
    "/partner/businesses",
    input,
  );
}

export function rotatePartnerKey(
  config: RahyabPartnerConfig,
  externalRef: string,
): Promise<RotatedKeyResult> {
  return partnerRequest<RotatedKeyResult>(
    config,
    "POST",
    `/partner/businesses/${encodeURIComponent(externalRef)}/rotate-key`,
  );
}

/** Normalises both the nested (`apiKey`) and flat rotate-key responses. */
export function readRotatedKey(result: RotatedKeyResult): ProvisionedApiKey {
  const key = result.apiKey?.key ?? result.key;
  const signingSecret = result.apiKey?.signingSecret ?? result.signingSecret;
  if (!key || !signingSecret) {
    throw new RahyabPartnerError(
      "پاسخ چرخش کلید رهیاب ناقص است (کلید یا سکرت برنگشت)",
    );
  }
  return {
    key,
    signingSecret,
    keyPrefix: result.apiKey?.keyPrefix ?? result.keyPrefix,
  };
}

export function rotatePartnerWebhookSecret(
  config: RahyabPartnerConfig,
  externalRef: string,
): Promise<RotatedWebhookSecretResult> {
  return partnerRequest<RotatedWebhookSecretResult>(
    config,
    "POST",
    `/partner/businesses/${encodeURIComponent(externalRef)}/rotate-webhook-secret`,
  );
}

export function deprovisionBusiness(
  config: RahyabPartnerConfig,
  externalRef: string,
): Promise<{ success?: boolean }> {
  return partnerRequest<{ success?: boolean }>(
    config,
    "DELETE",
    `/partner/businesses/${encodeURIComponent(externalRef)}`,
  );
}
