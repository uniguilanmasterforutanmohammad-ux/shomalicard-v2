import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PaymentsService } from "./payments.service";

@UseGuards(JwtAuthGuard)
@Controller("businesses/mine/:businessId/payments")
export class BusinessPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.payments.listForBusiness(user.sub, businessId);
  }
}
