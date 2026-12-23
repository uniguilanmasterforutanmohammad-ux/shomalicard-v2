import { Body, Controller, Get, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { PaymentsService } from "./payments.service";

/**
 * Public return URL for Payping package payments. Payping calls it with a
 * form-encoded POST (status/errorCode/data); we verify the transaction and
 * redirect the browser back to the web app. No session is required because the
 * payment reference identifies the record.
 */
@Controller("payments/payping")
export class PaymentsCallbackController {
  constructor(private readonly payments: PaymentsService) {}

  @Post("package")
  async callbackPost(
    @Body() body: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.payments.handleCallback(body);
    res.redirect(302, result.redirectUrl);
  }

  @Get("package")
  async callbackGet(
    @Query() query: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.payments.handleCallback(query);
    res.redirect(302, result.redirectUrl);
  }
}
