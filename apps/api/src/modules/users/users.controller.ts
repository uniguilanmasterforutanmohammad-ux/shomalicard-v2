import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthService } from "../auth/auth.service";
import { RequestEmailChangeOtpDto } from "./dto/request-email-change-otp.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { VerifyEmailChangeOtpDto } from "./dto/verify-email-change-otp.dto";
import { UsersService } from "./users.service";

@UseGuards(JwtAuthGuard)
@Controller("users")
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
  ) {}

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return this.users.getProfile(user.sub);
  }

  @Patch("me")
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(user.sub, dto);
  }

  @Post("me/email/otp/request")
  requestEmailChangeOtp(
    @CurrentUser() user: AuthUser,
    @Body() dto: RequestEmailChangeOtpDto,
    @Req() req: Request,
  ) {
    return this.auth.requestEmailChangeOtp(
      user.sub,
      dto.email,
      req.ip ?? "unknown",
    );
  }

  @Post("me/email/otp/verify")
  async verifyEmailChangeOtp(
    @CurrentUser() user: AuthUser,
    @Body() dto: VerifyEmailChangeOtpDto,
    @Req() req: Request,
  ) {
    await this.auth.verifyEmailChangeOtp(
      user.sub,
      dto.email,
      dto.code,
      req.ip ?? "unknown",
    );
    return this.users.getProfile(user.sub);
  }
}
