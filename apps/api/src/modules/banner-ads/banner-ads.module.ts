import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { PaymentsModule } from "../payments/payments.module";
import { WalletModule } from "../wallet/wallet.module";
import { BannerAdsAdminPromptsController } from "./banner-ads-admin-prompts.controller";
import { BannerAdsAdminController } from "./banner-ads-admin.controller";
import { BannerAdsPublicController } from "./banner-ads-public.controller";
import { BannerAdsController } from "./banner-ads.controller";
import { BannerAdsService } from "./banner-ads.service";
import { BannerPricingService } from "./banner-pricing.service";

@Module({
  imports: [PaymentsModule, WalletModule, AiModule, NotificationsModule],
  controllers: [
    BannerAdsController,
    BannerAdsPublicController,
    BannerAdsAdminController,
    BannerAdsAdminPromptsController,
  ],
  providers: [BannerAdsService, BannerPricingService],
  exports: [BannerAdsService],
})
export class BannerAdsModule {}
