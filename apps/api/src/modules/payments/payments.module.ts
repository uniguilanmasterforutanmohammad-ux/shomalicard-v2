import { Module } from "@nestjs/common";
import { BusinessAccessModule } from "../business-access/business-access.module";
import { BusinessPaymentsController } from "./business-payments.controller";
import { PaypingService } from "./payping.service";
import { PaymentsCallbackController } from "./payments-callback.controller";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";

@Module({
  imports: [BusinessAccessModule],
  controllers: [
    PaymentsController,
    PaymentsCallbackController,
    BusinessPaymentsController,
  ],
  providers: [PaymentsService, PaypingService],
  exports: [PaymentsService, PaypingService],
})
export class PaymentsModule {}
