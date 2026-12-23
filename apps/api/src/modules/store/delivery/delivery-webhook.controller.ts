import {
  BadRequestException,
  Controller,
  Headers,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import type { RawBodyRequest } from "@nestjs/common";
import type { Request } from "express";
import { RedisService } from "../../../common/redis/redis.service";
import { StoreDeliveryService } from "./delivery.service";

/**
 * Public, unauthenticated endpoint that receives Rahyab delivery webhooks.
 * Authenticity is established by the per-store HMAC signature, not by a session,
 * so this route is exempted from CSRF checks in the security middleware.
 */
@Controller("store/delivery")
export class StoreDeliveryWebhookController {
  constructor(
    private readonly delivery: StoreDeliveryService,
    private readonly redis: RedisService,
  ) {}

  @Post("webhook/:token")
  async handle(
    @Param("token") token: string,
    @Req() request: RawBodyRequest<Request>,
    @Headers("x-webhook-event") event?: string,
    @Headers("x-webhook-timestamp") timestamp?: string,
    @Headers("x-webhook-signature") signature?: string,
  ) {
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) {
      throw new BadRequestException("مقصد وبهوک نامعتبر است");
    }

    const count = await this.redis.incr(`delivery-webhook:${token}`);
    if (count === 1) {
      await this.redis.expire(`delivery-webhook:${token}`, 60);
    }
    if (count > 300) {
      throw new BadRequestException("تعداد درخواست‌های وبهوک بیش از حد مجاز است");
    }

    const rawBody = request.rawBody?.toString("utf8") ?? "";
    return this.delivery.handleWebhook(token, rawBody, {
      event,
      timestamp,
      signature,
    });
  }
}
