import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PaymentsService } from "./payments.service";

@UseGuards(JwtAuthGuard)
@Controller("me/payments")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.payments.listMine(user.sub);
  }

  @Get(":id")
  invoice(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.payments.getInvoice(user.sub, id);
  }
}
