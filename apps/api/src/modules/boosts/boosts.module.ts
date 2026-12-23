import { Module } from "@nestjs/common";
import { PaymentsModule } from "../payments/payments.module";
import { WalletModule } from "../wallet/wallet.module";
import { BoostsAdminController } from "./boosts-admin.controller";
import { BoostsController } from "./boosts.controller";
import { BoostsService } from "./boosts.service";

@Module({
  imports: [PaymentsModule, WalletModule],
  controllers: [BoostsController, BoostsAdminController],
  providers: [BoostsService],
  exports: [BoostsService],
})
export class BoostsModule {}
