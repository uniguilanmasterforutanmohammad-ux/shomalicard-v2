import { Module } from "@nestjs/common";
import { AiModelsAdminController } from "./ai-models-admin.controller";
import { AiModelsService } from "./ai-models.service";
import { AiController } from "./ai.controller";
import { AiService } from "./ai.service";
import { ChabokanAiService } from "./chabokan-ai.service";

@Module({
  controllers: [AiController, AiModelsAdminController],
  providers: [AiService, ChabokanAiService, AiModelsService],
  exports: [ChabokanAiService, AiModelsService],
})
export class AiModule {}
