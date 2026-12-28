import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
import { PasskeyDeleteDto } from "./dto/passkey-delete.dto";
import { PasskeyService } from "./passkey.service";

@UseGuards(JwtAuthGuard)
@Controller("users/me/passkeys")
export class PasskeysController {
  constructor(private readonly passkeys: PasskeyService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.passkeys.listPasskeys(user.sub);
  }

  @Post(":id/delete/request")
  requestDelete(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Req() req: Request,
  ) {
    return this.passkeys.requestDeleteCode(
      user.sub,
      user.sid,
      id,
      req.ip ?? "unknown",
    );
  }

  @Delete(":id")
  remove(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: PasskeyDeleteDto,
    @Req() req: Request,
  ) {
    return this.passkeys.deletePasskey(
      user.sub,
      user.sid,
      id,
      dto.attemptId,
      dto.code,
      req.ip ?? "unknown",
    );
  }
}
