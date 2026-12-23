import { Body, Controller, Get, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { StoreService } from "./store.service";

/**
 * Public return URL for Payping store-package payments. Payping posts the
 * result here; we verify it and redirect the browser back to the store page.
 */
@Controller("payments/payping")
export class StorePaymentsController {
  constructor(private readonly store: StoreService) {}

  @Post("store")
  async callbackPost(
    @Body() body: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.store.handlePaymentCallback(body);
    res.redirect(302, result.redirectUrl);
  }

  @Get("store")
  async callbackGet(
    @Query() query: Record<string, unknown>,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.store.handlePaymentCallback(query);
    res.redirect(302, result.redirectUrl);
  }
}
