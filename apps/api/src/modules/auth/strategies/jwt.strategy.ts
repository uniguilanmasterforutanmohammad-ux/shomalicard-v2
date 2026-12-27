import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import type { Request } from "express";
import { Strategy } from "passport-jwt";
import { ACCESS_COOKIE } from "../../../common/auth/auth.constants";
import { readCookie } from "../../../common/auth/cookies";
import { SessionStore } from "../../../common/auth/session.store";
import type { AuthUser } from "../../../common/decorators/current-user.decorator";

interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  name?: string;
  sid?: string;
  typ?: string;
}

function extractToken(req: Request): string | null {
  const cookieToken = readCookie(req, ACCESS_COOKIE);
  if (cookieToken) {
    return cookieToken;
  }
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly sessions: SessionStore,
  ) {
    super({
      jwtFromRequest: extractToken,
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("jwt.secret"),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (payload.typ !== "access") {
      throw new UnauthorizedException("توکن نامعتبر است");
    }
    if (await this.sessions.isBlocked(payload.sub)) {
      throw new UnauthorizedException("حساب کاربری شما مسدود شده است");
    }
    // Access tokens issued after session tracking carry a session id; if that
    // session was revoked (logout / "log out of all"), reject immediately
    // instead of waiting for the access token to expire.
    if (payload.sid && !(await this.sessions.hasSession(payload.sub, payload.sid))) {
      throw new UnauthorizedException("نشست شما پایان یافته است");
    }
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      name: payload.name,
      sid: payload.sid,
    };
  }
}
