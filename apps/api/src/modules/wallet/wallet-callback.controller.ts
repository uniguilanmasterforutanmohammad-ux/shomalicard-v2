import { Body, Controller, Get, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { WalletService } from "./wallet.service";

/**
 * Public return URL for Payping wallet top-up payments. No session is required
 * because the payment reference identifies the pending transaction.
 */
@Controller("payments/payping")
export class WalletCallbackController {
  constructor(private readonly wallet: WalletService) {}

  @Post("wallet")
  async callbackPost(
    @Body() body: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.wallet.handleTopupCallback(body);
    res.redirect(302, result.redirectUrl);
  }

  @Get("wallet")
  async callbackGet(
    @Query() query: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.wallet.handleTopupCallback(query);
    res.redirect(302, result.redirectUrl);
  }
}
