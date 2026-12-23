import { Module } from "@nestjs/common";
import { BusinessAdminsController } from "./business-admins.controller";
import { BusinessAdminsService } from "./business-admins.service";

@Module({
  controllers: [BusinessAdminsController],
  providers: [BusinessAdminsService],
  exports: [BusinessAdminsService],
})
export class BusinessAdminsModule {}
