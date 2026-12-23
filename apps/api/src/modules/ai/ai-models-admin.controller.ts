import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { AiModelsService } from "./ai-models.service";
import { CreateAiModelDto, UpdateAiModelDto } from "./dto/ai-model.dto";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/ai/models")
export class AiModelsAdminController {
  constructor(private readonly models: AiModelsService) {}

  @Get()
  list() {
    return this.models.listAll();
  }

  @Post()
  create(@Body() dto: CreateAiModelDto) {
    return this.models.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateAiModelDto) {
    return this.models.update(id, dto);
  }
}
