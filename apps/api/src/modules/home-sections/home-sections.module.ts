import { Module } from "@nestjs/common";
import { HomeSectionsAdminController } from "./home-sections-admin.controller";
import { HomeSectionsController } from "./home-sections.controller";
import { HomeSectionsService } from "./home-sections.service";

@Module({
  controllers: [HomeSectionsController, HomeSectionsAdminController],
  providers: [HomeSectionsService],
  exports: [HomeSectionsService],
})
export class HomeSectionsModule {}
