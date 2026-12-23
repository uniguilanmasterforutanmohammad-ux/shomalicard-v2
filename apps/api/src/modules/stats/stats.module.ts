import { Module } from "@nestjs/common";
import { SiteController } from "./site.controller";
import { StatsController } from "./stats.controller";
import { StatsService } from "./stats.service";

@Module({
  controllers: [StatsController, SiteController],
  providers: [StatsService],
})
export class StatsModule {}
