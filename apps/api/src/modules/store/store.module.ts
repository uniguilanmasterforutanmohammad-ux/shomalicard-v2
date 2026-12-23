import { Module } from "@nestjs/common";
import { PaymentsModule } from "../payments/payments.module";
import { WalletModule } from "../wallet/wallet.module";
import { StoreDeliveryController } from "./delivery/delivery.controller";
import { StoreDeliveryService } from "./delivery/delivery.service";
import { StoreDeliverySyncService } from "./delivery/delivery-sync.service";
import { StoreDeliveryWebhookController } from "./delivery/delivery-webhook.controller";
import { StoreAdminController } from "./store-admin.controller";
import { StoreController } from "./store.controller";
import { StorePaymentsController } from "./store-payments.controller";
import { StoreService } from "./store.service";

@Module({
  imports: [PaymentsModule, WalletModule],
  controllers: [
    StoreController,
    StorePaymentsController,
    StoreDeliveryController,
    StoreDeliveryWebhookController,
    StoreAdminController,
  ],
  providers: [StoreService, StoreDeliveryService, StoreDeliverySyncService],
  exports: [StoreService, StoreDeliveryService],
})
export class StoreModule {}
