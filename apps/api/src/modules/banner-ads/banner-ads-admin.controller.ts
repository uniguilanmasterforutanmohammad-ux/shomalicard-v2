import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { BannerAdsService } from "./banner-ads.service";
import {
  AdminUpdateBannerAdDto,
  ApproveBannerAdDto,
  QueryAdminBannerAdsDto,
  RejectBannerAdDto,
  UpdateBannerAdSettingsDto,
} from "./dto/banner-ad.dto";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/banner-ads")
export class BannerAdsAdminController {
  constructor(private readonly banners: BannerAdsService) {}

  @Get("settings")
  settings() {
    return this.banners.getSettings();
  }

  @Patch("settings")
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateBannerAdSettingsDto,
  ) {
    return this.banners.updateSettings(dto, user.sub);
  }

  @Get("pricing")
  pricing() {
    return this.banners.getAdminPricing();
  }

  @Post("pricing/refresh")
  refreshPricing() {
    return this.banners.refreshAdminPricing();
  }

  @Get()
  list(@Query() query: QueryAdminBannerAdsDto) {
    return this.banners.adminList(query);
  }

  @Patch(":id")
  updateAd(@Param("id") id: string, @Body() dto: AdminUpdateBannerAdDto) {
    return this.banners.adminUpdateAd(id, dto);
  }

  @Post(":id/approve")
  approve(@Param("id") id: string, @Body() dto: ApproveBannerAdDto) {
    return this.banners.approve(id, dto);
  }

  @Post(":id/reject")
  reject(@Param("id") id: string, @Body() dto: RejectBannerAdDto) {
    return this.banners.reject(id, dto);
  }
}
