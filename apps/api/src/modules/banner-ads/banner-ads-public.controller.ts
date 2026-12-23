import { Body, Controller, Param, Post } from "@nestjs/common";
import { BannerAdsService } from "./banner-ads.service";
import { RecordBannerAdClickDto } from "./dto/banner-ad.dto";

@Controller("banner-ads")
export class BannerAdsPublicController {
  constructor(private readonly banners: BannerAdsService) {}

  @Post(":id/impression")
  async impression(
    @Param("id") id: string,
    @Body() dto: RecordBannerAdClickDto,
  ) {
    await this.banners.recordImpressions([id], {
      path: dto.path,
      citySlug: dto.citySlug,
      categorySlug: dto.categorySlug,
    });
    return { recorded: true };
  }

  @Post(":id/click")
  click(@Param("id") id: string, @Body() dto: RecordBannerAdClickDto) {
    return this.banners.recordClick(id, dto);
  }
}
