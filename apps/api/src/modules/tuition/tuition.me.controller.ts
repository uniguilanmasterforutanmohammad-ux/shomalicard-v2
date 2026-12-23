import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { TuitionService } from "./tuition.service";

@UseGuards(JwtAuthGuard)
@Controller("me/businesses")
export class TuitionMeController {
  constructor(private readonly tuition: TuitionService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.tuition.listMyBusinesses(user.sub);
  }

  @Get(":businessId")
  detail(@CurrentUser() user: AuthUser, @Param("businessId") businessId: string) {
    return this.tuition.getMyBusiness(user.sub, businessId);
  }
}
