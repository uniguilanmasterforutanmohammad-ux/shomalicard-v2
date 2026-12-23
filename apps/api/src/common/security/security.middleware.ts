import { randomBytes, timingSafeEqual } from "node:crypto";
import type { ConfigService } from "@nestjs/config";
import type { NextFunction, Request, Response } from "express";
import { CSRF_COOKIE, CSRF_HEADER } from "../auth/auth.constants";
import { parseCookies } from "../auth/cookies";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Routes that authenticate requests with a provider HMAC signature instead of a
 * browser session + CSRF token. They must skip the CSRF check.
 */
const CSRF_EXEMPT_PREFIXES = [
  "/api/store/delivery/webhook/",
  "/api/payments/payping/",
];

function isCsrfExempt(path: string): boolean {
  return CSRF_EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function createSecurityMiddleware(config: ConfigService) {
  const secure = config.get<boolean>("auth.cookieSecure") === true;
  const domain = config.get<string>("auth.cookieDomain");
  const allowedOrigins = config.get<string[]>("auth.appOrigins") ?? [];

  return (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Cache-Control", "no-store");

    const cookies = parseCookies(req.headers.cookie);
    let csrfToken = cookies[CSRF_COOKIE];
    if (!csrfToken || !/^[a-f0-9]{64}$/.test(csrfToken)) {
      csrfToken = randomBytes(32).toString("hex");
      res.cookie(CSRF_COOKIE, csrfToken, {
        httpOnly: false,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: 24 * 60 * 60 * 1000,
        ...(domain ? { domain } : {}),
      });
    }

    (req as Request & { csrfToken?: string }).csrfToken = csrfToken;

    if (!SAFE_METHODS.has(req.method) && !isCsrfExempt(req.path)) {
      const origin = req.headers.origin;
      if (origin && !allowedOrigins.includes(origin)) {
        res.status(403).json({
          success: false,
          error: "درخواست از منبع مجاز نیست",
        });
        return;
      }

      const header = req.headers[CSRF_HEADER];
      const token = Array.isArray(header) ? header[0] : header;
      if (!token || !safeEqual(token, csrfToken)) {
        res.status(403).json({
          success: false,
          error: "توکن CSRF نامعتبر است",
        });
        return;
      }
    }

    next();
  };
}
