import { Module } from "@nestjs/common";
import { NeshanController } from "./neshan.controller";
import { NeshanService } from "./neshan.service";

@Module({
  controllers: [NeshanController],
  providers: [NeshanService],
  exports: [NeshanService],
})
export class NeshanModule {}
