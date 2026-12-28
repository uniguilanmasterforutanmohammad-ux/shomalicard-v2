import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { CookieOptions, Response } from "express";
import {
  ACCESS_COOKIE,
  HANDOFF_COOKIE,
  HANDOFF_COOKIE_PATH,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  WEBAUTHN_COOKIE,
  WEBAUTHN_COOKIE_PATH,
} from "../../common/auth/auth.constants";

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthCookiesService {
  private readonly secure: boolean;
  private readonly domain?: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;

  constructor(config: ConfigService) {
    this.secure = config.get<boolean>("auth.cookieSecure") === true;
    this.domain = config.get<string>("auth.cookieDomain");
    this.accessTtlSeconds = config.get<number>("auth.accessTtlSeconds") ?? 900;
    this.refreshTtlSeconds =
      config.get<number>("auth.refreshTtlSeconds") ?? 2592000;
  }

  private baseOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.secure,
      sameSite: "lax",
      ...(this.domain ? { domain: this.domain } : {}),
    };
  }

  setAuthCookies(res: Response, tokens: TokenPair): void {
    res.cookie(ACCESS_COOKIE, tokens.accessToken, {
      ...this.baseOptions(),
      path: "/",
      maxAge: this.accessTtlSeconds * 1000,
    });
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...this.baseOptions(),
      path: REFRESH_COOKIE_PATH,
      maxAge: this.refreshTtlSeconds * 1000,
    });
  }

  clearAuthCookies(res: Response): void {
    res.clearCookie(ACCESS_COOKIE, {
      ...this.baseOptions(),
      path: "/",
    });
    res.clearCookie(REFRESH_COOKIE, {
      ...this.baseOptions(),
      path: REFRESH_COOKIE_PATH,
    });
  }

  setWebAuthnBindingCookie(
    res: Response,
    bindingId: string,
    ttlSeconds: number,
  ): void {
    res.cookie(WEBAUTHN_COOKIE, bindingId, {
      ...this.baseOptions(),
      path: WEBAUTHN_COOKIE_PATH,
      maxAge: ttlSeconds * 1000,
    });
  }

  clearWebAuthnBindingCookie(res: Response): void {
    res.clearCookie(WEBAUTHN_COOKIE, {
      ...this.baseOptions(),
      path: WEBAUTHN_COOKIE_PATH,
    });
  }

  setHandoffCookie(res: Response, secret: string, ttlSeconds: number): void {
    res.cookie(HANDOFF_COOKIE, secret, {
      ...this.baseOptions(),
      path: HANDOFF_COOKIE_PATH,
      maxAge: ttlSeconds * 1000,
    });
  }

  clearHandoffCookie(res: Response): void {
    res.clearCookie(HANDOFF_COOKIE, {
      ...this.baseOptions(),
      path: HANDOFF_COOKIE_PATH,
    });
  }
}
