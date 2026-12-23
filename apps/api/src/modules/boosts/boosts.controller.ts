import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { BoostsService } from "./boosts.service";
import { PurchaseBoostDto } from "./dto/boost.dto";

@UseGuards(JwtAuthGuard)
@Controller("businesses/mine/:businessId/boosts")
export class BoostsController {
  constructor(private readonly boosts: BoostsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.boosts.listForBusiness(user.sub, businessId);
  }

  @Post(":slug/purchase")
  purchase(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("slug") slug: string,
    @Body() dto: PurchaseBoostDto,
  ) {
    return this.boosts.purchase(
      user.sub,
      businessId,
      slug,
      dto.method ?? "gateway",
      dto.confirmSchedule ?? false,
    );
  }

  @Get(":slug/quote")
  quote(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("slug") slug: string,
  ) {
    return this.boosts.quote(user.sub, businessId, slug);
  }
}
