import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import type { PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/server";
import {
  HANDOFF_COOKIE,
  WEBAUTHN_COOKIE,
} from "../../common/auth/auth.constants";
import { readCookie } from "../../common/auth/cookies";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthCookiesService } from "./auth-cookies.service";
import { AuthService, type TokenUser } from "./auth.service";
import { PasskeyLoginVerifyDto } from "./dto/passkey-login-verify.dto";
import { PasskeyRegisterOptionsDto } from "./dto/passkey-register-options.dto";
import { PasskeyRegisterVerifyDto } from "./dto/passkey-register-verify.dto";
import {
  PasskeyService,
  type PasskeyRegistrationOptionsResult,
  type PasskeyRegistrationRequestResult,
  type PasskeySmsMode,
} from "./passkey.service";

function readUserAgent(req: Request): string | null {
  const value = req.headers["user-agent"];
  return typeof value === "string" ? value : null;
}

@Controller("auth/passkey")
export class PasskeyController {
  constructor(
    private readonly passkeys: PasskeyService,
    private readonly auth: AuthService,
    private readonly cookies: AuthCookiesService,
  ) {}

  @Get("config")
  config(): { mode: PasskeySmsMode } {
    return { mode: this.passkeys.getSmsMode() };
  }

  @UseGuards(JwtAuthGuard)
  @Post("register/request")
  requestRegistration(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ): Promise<PasskeyRegistrationRequestResult> {
    return this.passkeys.requestRegistrationCode(
      user.sub,
      user.sid,
      req.ip ?? "unknown",
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post("register/options")
  registrationOptions(
    @CurrentUser() user: AuthUser,
    @Body() dto: PasskeyRegisterOptionsDto,
    @Req() req: Request,
  ): Promise<PasskeyRegistrationOptionsResult> {
    return this.passkeys.createRegistrationOptions(
      user.sub,
      user.sid,
      dto.attemptId,
      dto.code,
      req.ip ?? "unknown",
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post("register/verify")
  verifyRegistration(
    @CurrentUser() user: AuthUser,
    @Body() dto: PasskeyRegisterVerifyDto,
    @Req() req: Request,
  ): Promise<{ passkey: unknown }> {
    return this.passkeys.verifyRegistration(
      user.sub,
      user.sid,
      dto.attemptId,
      dto.grantId,
      dto.response,
      req.ip ?? "unknown",
    );
  }

  @Post("login/options")
  async loginOptions(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ options: PublicKeyCredentialRequestOptionsJSON }> {
    const result = await this.passkeys.createLoginOptions(
      req.ip ?? "unknown",
    );
    this.cookies.setWebAuthnBindingCookie(
      res,
      result.bindingId,
      result.ttlSeconds,
    );
    return { options: result.options };
  }

  @Post("login/verify")
  async loginVerify(
    @Body() dto: PasskeyLoginVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: TokenUser }> {
    const bindingId = readCookie(req, WEBAUTHN_COOKIE) ?? undefined;
    const result = await this.passkeys.verifyLogin(
      dto.response,
      bindingId,
      req.ip ?? "unknown",
    );
    const session = await this.auth.issueSessionForUser(result.userId, {
      ip: req.ip ?? null,
      userAgent: readUserAgent(req),
    });
    this.cookies.setAuthCookies(res, session.tokens);
    this.cookies.clearWebAuthnBindingCookie(res);
    return { user: session.user };
  }

  @Post("handoff/start")
  async handoffStart(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ handoffId: string; expiresIn: number }> {
    const result = await this.passkeys.startHandoff(req.ip ?? "unknown");
    this.cookies.setHandoffCookie(res, result.secret, result.expiresIn);
    return { handoffId: result.handoffId, expiresIn: result.expiresIn };
  }

  @Get("handoff/:handoffId/status")
  async handoffStatus(
    @Param("handoffId") handoffId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<
    | { status: "pending" }
    | { status: "expired" }
    | { status: "approved"; user: TokenUser }
  > {
    const secret = readCookie(req, HANDOFF_COOKIE);
    const result = await this.passkeys.pollHandoff(
      handoffId,
      secret,
      req.ip ?? "unknown",
    );
    if (result.status !== "approved") {
      return result;
    }
    const session = await this.auth.issueSessionForUser(result.userId, {
      ip: req.ip ?? null,
      userAgent: readUserAgent(req),
    });
    this.cookies.setAuthCookies(res, session.tokens);
    this.cookies.clearHandoffCookie(res);
    return { status: "approved", user: session.user };
  }

  @Post("handoff/:handoffId/options")
  async handoffOptions(
    @Param("handoffId") handoffId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ options: PublicKeyCredentialRequestOptionsJSON }> {
    const result = await this.passkeys.createHandoffAuthOptions(
      handoffId,
      req.ip ?? "unknown",
    );
    this.cookies.setWebAuthnBindingCookie(
      res,
      result.bindingId,
      result.ttlSeconds,
    );
    return { options: result.options };
  }

  @Post("handoff/:handoffId/verify")
  async handoffVerify(
    @Param("handoffId") handoffId: string,
    @Body() dto: PasskeyLoginVerifyDto,
    @Req() req: Request,
  ): Promise<{ ok: boolean }> {
    const bindingId = readCookie(req, WEBAUTHN_COOKIE) ?? undefined;
    return this.passkeys.verifyHandoffAuth(
      handoffId,
      dto.response,
      bindingId,
      req.ip ?? "unknown",
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get("prompt")
  async prompt(@CurrentUser() user: AuthUser): Promise<{ shouldPrompt: boolean }> {
    return { shouldPrompt: await this.passkeys.shouldPrompt(user.sub) };
  }

  @UseGuards(JwtAuthGuard)
  @Post("prompt/seen")
  async markPromptSeen(
    @CurrentUser() user: AuthUser,
  ): Promise<{ success: boolean }> {
    await this.passkeys.markPromptSeen(user.sub);
    return { success: true };
  }

  @UseGuards(JwtAuthGuard)
  @Post("prompt/dismiss")
  async dismissPrompt(
    @CurrentUser() user: AuthUser,
  ): Promise<{ success: boolean }> {
    await this.passkeys.dismissPrompt(user.sub);
    return { success: true };
  }
}
