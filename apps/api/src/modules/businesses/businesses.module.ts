import { Module } from "@nestjs/common";
import { BannerAdsModule } from "../banner-ads/banner-ads.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { StoreModule } from "../store/store.module";
import { BusinessesController } from "./businesses.controller";
import { BusinessesService } from "./businesses.service";

@Module({
  imports: [StoreModule, NotificationsModule, BannerAdsModule],
  controllers: [BusinessesController],
  providers: [BusinessesService],
  exports: [BusinessesService],
})
export class BusinessesModule {}
