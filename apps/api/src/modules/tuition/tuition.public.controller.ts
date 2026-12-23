import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthCookiesService } from "../auth/auth-cookies.service";
import { JoinRequestDto, JoinVerifyDto } from "./dto/join.dto";
import { TuitionService } from "./tuition.service";

@Controller("public/businesses")
export class TuitionPublicController {
  constructor(
    private readonly tuition: TuitionService,
    private readonly cookies: AuthCookiesService,
  ) {}

  @Get(":slug/join")
  info(@Param("slug") slug: string) {
    return this.tuition.getJoinInfo(slug);
  }

  @Post(":slug/join/request")
  request(
    @Param("slug") slug: string,
    @Body() dto: JoinRequestDto,
    @Req() req: Request,
  ) {
    return this.tuition.requestJoin(slug, dto, req.ip ?? "unknown");
  }

  @Post(":slug/join/verify")
  async verify(
    @Param("slug") slug: string,
    @Body() dto: JoinVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.tuition.verifyJoin(
      slug,
      dto,
      req.ip ?? "unknown",
    );
    this.cookies.setAuthCookies(res, result.tokens);
    return {
      user: result.user,
      business: result.business,
      membership: result.membership,
    };
  }
}
