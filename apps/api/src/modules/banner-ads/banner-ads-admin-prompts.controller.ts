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
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { BannerAdsService } from "./banner-ads.service";
import {
  CreateBannerPromptDto,
  UpdateBannerPromptDto,
} from "./dto/banner-ad.dto";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/banner-ads/prompts")
export class BannerAdsAdminPromptsController {
  constructor(private readonly banners: BannerAdsService) {}

  @Get()
  list() {
    return this.banners.listPrompts(true);
  }

  @Post()
  create(@Body() dto: CreateBannerPromptDto) {
    return this.banners.createPrompt(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateBannerPromptDto) {
    return this.banners.updatePrompt(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.banners.removePrompt(id);
  }
}
