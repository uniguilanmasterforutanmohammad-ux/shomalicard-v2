import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { BusinessAdminsController } from "./business-admins.controller";
import { BusinessAdminsService } from "./business-admins.service";

@Module({
  imports: [NotificationsModule],
  controllers: [BusinessAdminsController],
  providers: [BusinessAdminsService],
  exports: [BusinessAdminsService],
})
export class BusinessAdminsModule {}
