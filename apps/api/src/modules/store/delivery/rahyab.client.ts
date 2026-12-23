import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export interface RahyabCredentials {
  /** e.g. https://delivery.shomalicard.ir/api/v1 */
  baseUrl: string;
  apiKey: string;
  signingSecret: string;
}

export interface RahyabRequestOptions {
  idempotencyKey?: string;
  timeoutMs?: number;
  /**
   * Retries for transient failures. Defaults to 1 for GET requests and for
   * calls that carry an `Idempotency-Key` (safe to repeat), otherwise 0.
   */
  retries?: number;
}

/** CDN/edge statuses that are safe to retry when the call is idempotent. */
const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAY_MS = 400;

export class RahyabRequestError extends Error {
  readonly status?: number;
  readonly details?: unknown;
  /** Machine-readable provider code, e.g. `INSUFFICIENT_WALLET`. */
  readonly code?: string;

  constructor(
    message: string,
    status?: number,
    details?: unknown,
    code?: string,
  ) {
    super(message);
    this.name = "RahyabRequestError";
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

interface RahyabErrorBody {
  message?: unknown;
  error?: unknown;
  code?: unknown;
  requestId?: unknown;
}

function describeError(status: number, payload: RahyabErrorBody | string): string {
  if (typeof payload === "string") {
    return payload.slice(0, 300);
  }
  const message =
    typeof payload.message === "string"
      ? payload.message
      : typeof payload.error === "string"
        ? payload.error
        : null;
  return message ? `${status} — ${message}` : `خطای رهیاب (${status})`;
}

/**
 * Signs and performs a request against the Rahyab external API.
 *
 * Signature payload (line separated), per Rahyab docs:
 *   timestamp \n nonce \n METHOD \n originalUrl \n sha256hex(rawBody)
 * `originalUrl` includes the `/api/v1` prefix and the query string.
 */
export async function rahyabRequest<T>(
  credentials: RahyabCredentials,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  options: RahyabRequestOptions = {},
): Promise<T> {
  const base = credentials.baseUrl.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${normalizedPath}`);
  const rawBody = body === undefined ? "" : JSON.stringify(body);
  const bodyHash = createHash("sha256").update(rawBody).digest("hex");
  const idempotent = method === "GET" || Boolean(options.idempotencyKey);
  const maxAttempts = 1 + Math.max(0, options.retries ?? (idempotent ? 1 : 0));

  let lastError: RahyabRequestError | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
    }

    // A fresh timestamp/nonce/signature per attempt keeps Rahyab's replay guard happy.
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = randomUUID();
    const signingPayload = [
      timestamp,
      nonce,
      method,
      `${url.pathname}${url.search}`,
      bodyHash,
    ].join("\n");
    const signature = createHmac("sha256", credentials.signingSecret)
      .update(signingPayload)
      .digest("base64url");

    const headers: Record<string, string> = {
      "X-API-Key": credentials.apiKey,
      "X-Timestamp": timestamp,
      "X-Nonce": nonce,
      "X-Signature": signature,
    };
    if (rawBody) {
      headers["Content-Type"] = "application/json";
    }
    if (options.idempotencyKey) {
      headers["Idempotency-Key"] = options.idempotencyKey.slice(0, 100);
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: rawBody || undefined,
        signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
      });
    } catch (error) {
      lastError = new RahyabRequestError(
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
        ? (payload as RahyabErrorBody)
        : undefined;
    lastError = new RahyabRequestError(
      describeError(response.status, payload as RahyabErrorBody | string),
      response.status,
      payload,
      typeof errorBody?.code === "string" ? errorBody.code : undefined,
    );
    if (idempotent && RETRYABLE_STATUSES.has(response.status)) {
      continue;
    }
    throw lastError;
  }

  throw lastError ?? new RahyabRequestError("اتصال به رهیاب برقرار نشد");
}

/** Rahyab responses may be wrapped as `{ success, data }`; unwrap when present. */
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

/**
 * Verifies an inbound Rahyab webhook signature.
 * Signed value: `timestamp + "." + rawBody`, HMAC-SHA256, base64url, prefixed `sha256=`.
 */
export function verifyRahyabWebhook(args: {
  timestamp: string | undefined;
  signature: string | undefined;
  rawBody: string;
  secret: string;
  toleranceSeconds?: number;
}): boolean {
  const { timestamp, signature, rawBody, secret } = args;
  if (!timestamp || !signature) {
    return false;
  }

  const numericTimestamp = Number(timestamp);
  const tolerance = args.toleranceSeconds ?? 600;
  if (
    Number.isFinite(numericTimestamp) &&
    tolerance > 0 &&
    Math.abs(Math.floor(Date.now() / 1000) - numericTimestamp) > tolerance
  ) {
    return false;
  }

  const expected = `sha256=${createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("base64url")}`;
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
