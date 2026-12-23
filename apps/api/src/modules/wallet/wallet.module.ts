import { Module } from "@nestjs/common";
import { PaymentsModule } from "../payments/payments.module";
import { WalletAdminController } from "./wallet-admin.controller";
import { WalletCallbackController } from "./wallet-callback.controller";
import { WalletController } from "./wallet.controller";
import { WalletService } from "./wallet.service";

@Module({
  imports: [PaymentsModule],
  controllers: [
    WalletController,
    WalletAdminController,
    WalletCallbackController,
  ],
  providers: [WalletService],
  exports: [WalletService],
})
export class WalletModule {}
