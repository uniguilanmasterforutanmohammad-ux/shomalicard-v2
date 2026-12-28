import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { REFRESH_COOKIE } from "../../common/auth/auth.constants";
import { readCookie } from "../../common/auth/cookies";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthCookiesService } from "./auth-cookies.service";
import { AuthService } from "./auth.service";
import { PasskeyService } from "./passkey.service";
import { RequestEmailOtpDto } from "./dto/request-email-otp.dto";
import { RequestOtpDto } from "./dto/request-otp.dto";
import { VerifyEmailOtpDto } from "./dto/verify-email-otp.dto";
import { VerifyOtpDto } from "./dto/verify-otp.dto";

type CsrfRequest = Request & { csrfToken?: string };

function readUserAgent(req: Request): string | null {
  const value = req.headers["user-agent"];
  return typeof value === "string" ? value : null;
}

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: AuthCookiesService,
    private readonly passkeys: PasskeyService,
  ) {}

  @Get("csrf")
  csrf(@Req() req: CsrfRequest): { token: string } {
    return { token: req.csrfToken ?? "" };
  }

  @Post("otp/request")
  requestOtp(@Body() dto: RequestOtpDto, @Req() req: Request) {
    return this.auth.requestOtp(dto, req.ip ?? "unknown");
  }

  @Post("otp/verify")
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.verifyOtp(
      dto,
      req.ip ?? "unknown",
      readUserAgent(req),
    );
    this.cookies.setAuthCookies(res, result.tokens);
    const passkeyPrompt = await this.passkeys.shouldPrompt(result.user.id);
    return { user: result.user, passkeyPrompt };
  }

  @Post("email/otp/request")
  requestEmailOtp(@Body() dto: RequestEmailOtpDto, @Req() req: Request) {
    return this.auth.requestEmailOtp(dto, req.ip ?? "unknown");
  }

  @Post("email/otp/verify")
  async verifyEmailOtp(
    @Body() dto: VerifyEmailOtpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.verifyEmailOtp(
      dto,
      req.ip ?? "unknown",
      readUserAgent(req),
    );
    this.cookies.setAuthCookies(res, result.tokens);
    const passkeyPrompt = await this.passkeys.shouldPrompt(result.user.id);
    return { user: result.user, passkeyPrompt };
  }

  @Post("refresh")
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.refresh(
      readCookie(req, REFRESH_COOKIE),
      req.ip ?? null,
      readUserAgent(req),
    );
    this.cookies.setAuthCookies(res, result.tokens);
    return { user: result.user };
  }

  @Post("logout")
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(readCookie(req, REFRESH_COOKIE));
    this.cookies.clearAuthCookies(res);
    return { success: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
