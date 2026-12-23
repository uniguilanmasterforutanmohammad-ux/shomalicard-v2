import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PaymentsModule } from "../payments/payments.module";
import { TuitionAdminController } from "./tuition-admin.controller";
import { TuitionBusinessController } from "./tuition.business.controller";
import { TuitionMeController } from "./tuition.me.controller";
import { TuitionPublicController } from "./tuition.public.controller";
import { TuitionService } from "./tuition.service";

@Module({
  imports: [AuthModule, PaymentsModule],
  controllers: [
    TuitionAdminController,
    TuitionPublicController,
    TuitionBusinessController,
    TuitionMeController,
  ],
  providers: [TuitionService],
  exports: [TuitionService],
})
export class TuitionModule {}
