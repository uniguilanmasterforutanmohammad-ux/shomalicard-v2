import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthCookiesService } from "../auth/auth-cookies.service";
import { AuthService } from "../auth/auth.service";
import { AddCardDto } from "./dto/add-card.dto";
import { AddIdentityDto } from "./dto/add-identity.dto";
import { AddLicenseDto } from "./dto/add-license.dto";
import { AddPhoneDto } from "./dto/add-phone.dto";
import { PayInquiriesDto } from "./dto/pay-inquiries.dto";
import { MyInquiriesService } from "./my-inquiries.service";

@UseGuards(JwtAuthGuard)
@Controller("me/inquiries")
export class MyInquiriesController {
  constructor(
    private readonly inquiries: MyInquiriesService,
    private readonly auth: AuthService,
    private readonly cookies: AuthCookiesService,
  ) {}

  @Get()
  overview(@CurrentUser() user: AuthUser) {
    return this.inquiries.getOverview(user.sub);
  }

  @Post("identity")
  addIdentity(@CurrentUser() user: AuthUser, @Body() dto: AddIdentityDto) {
    return this.inquiries.addIdentity(user.sub, dto);
  }

  @Post("phone")
  addPhone(@CurrentUser() user: AuthUser, @Body() dto: AddPhoneDto) {
    return this.inquiries.addPhone(user.sub, dto.phone);
  }

  @Post("card")
  addCard(@CurrentUser() user: AuthUser, @Body() dto: AddCardDto) {
    return this.inquiries.addCard(user.sub, dto.cardNumber);
  }

  @Post("license")
  addLicense(@CurrentUser() user: AuthUser, @Body() dto: AddLicenseDto) {
    return this.inquiries.addLicense(user.sub, dto.trackingCode);
  }

  @Delete("pending/:id")
  removePending(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.inquiries.removePending(user.sub, id);
  }

  @Post("pay")
  async pay(
    @CurrentUser() user: AuthUser,
    @Body() dto: PayInquiriesDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.inquiries.startPayment(
      user.sub,
      dto?.method ?? "gateway",
    );
    if ("mergedUserId" in result && result.mergedUserId) {
      const session = await this.auth.issueSessionForUser(result.mergedUserId);
      this.cookies.setAuthCookies(res, session.tokens);
    }
    return result;
  }

  @Get("transactions")
  transactions(@CurrentUser() user: AuthUser) {
    return this.inquiries.listTransactions(user.sub);
  }

  @Get("transactions/:id")
  invoice(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.inquiries.getInvoice(user.sub, id);
  }
}

/**
 * Public return URL for Payping inquiry payments. Payping posts the result
 * here; we verify it and redirect the browser back to the inquiries page.
 */
@Controller("payments/payping")
export class InquiryPaymentsController {
  constructor(
    private readonly inquiries: MyInquiriesService,
    private readonly auth: AuthService,
    private readonly cookies: AuthCookiesService,
  ) {}

  @Post("inquiry")
  async callbackPost(
    @Body() body: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    await this.respond(body, res);
  }

  @Get("inquiry")
  async callbackGet(
    @Query() query: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    await this.respond(query, res);
  }

  private async respond(
    payload: Record<string, unknown>,
    res: Response,
  ): Promise<void> {
    const result = await this.inquiries.handleCallback(payload);
    if (result.mergedUserId) {
      const session = await this.auth.issueSessionForUser(result.mergedUserId);
      this.cookies.setAuthCookies(res, session.tokens);
    }
    res.redirect(302, result.redirectUrl);
  }
}
