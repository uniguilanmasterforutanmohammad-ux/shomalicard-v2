import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { PaymentsModule } from "../payments/payments.module";
import { WalletModule } from "../wallet/wallet.module";
import { InquiriesAdminController } from "./inquiries-admin.controller";
import { InquiryProviderService } from "./inquiry-provider.service";
import { InquiriesService } from "./inquiries.service";
import {
  InquiryPaymentsController,
  MyInquiriesController,
} from "./my-inquiries.controller";
import { MyInquiriesService } from "./my-inquiries.service";

@Module({
  imports: [AuthModule, PaymentsModule, NotificationsModule, WalletModule],
  controllers: [
    InquiriesAdminController,
    MyInquiriesController,
    InquiryPaymentsController,
  ],
  providers: [InquiriesService, MyInquiriesService, InquiryProviderService],
  exports: [InquiriesService, MyInquiriesService],
})
export class InquiriesModule {}
