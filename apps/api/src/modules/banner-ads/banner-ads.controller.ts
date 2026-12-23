import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { BannerAdsService } from "./banner-ads.service";
import {
  GenerateBannerAdDto,
  PayBannerAdDto,
  UpdateBannerAdDto,
} from "./dto/banner-ad.dto";

@UseGuards(JwtAuthGuard)
@Controller("businesses/mine/:businessId/banner-ads")
export class BannerAdsController {
  constructor(private readonly banners: BannerAdsService) {}

  @Get()
  workspace(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.banners.getBusinessWorkspace(user.sub, businessId);
  }

  @Post("quote")
  quote(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: GenerateBannerAdDto,
  ) {
    return this.banners.quote(user.sub, businessId, dto);
  }

  @Post("prepare")
  prepare(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: GenerateBannerAdDto,
  ) {
    return this.banners.prepare(user.sub, businessId, dto);
  }

  @Post(":id/generate")
  generate(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
  ) {
    return this.banners.generatePaid(user.sub, businessId, id);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
    @Body() dto: UpdateBannerAdDto,
  ) {
    return this.banners.updateDraft(user.sub, businessId, id, dto);
  }

  @Delete(":id")
  remove(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
  ) {
    return this.banners.deleteDraft(user.sub, businessId, id);
  }

  @Post(":id/pay")
  pay(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
    @Body() dto: PayBannerAdDto,
  ) {
    return this.banners.pay(
      user.sub,
      businessId,
      id,
      dto.method ?? "gateway",
    );
  }
}
