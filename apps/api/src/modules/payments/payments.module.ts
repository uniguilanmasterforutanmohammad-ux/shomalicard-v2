import { Module } from "@nestjs/common";
import { PaypingService } from "./payping.service";
import { PaymentsCallbackController } from "./payments-callback.controller";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";

@Module({
  controllers: [PaymentsController, PaymentsCallbackController],
  providers: [PaymentsService, PaypingService],
  exports: [PaymentsService, PaypingService],
})
export class PaymentsModule {}
