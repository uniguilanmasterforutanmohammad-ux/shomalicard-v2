import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import {
  CreateManagementPackageDto,
  UpdateManagementPackageDto,
} from "./dto/management-package.dto";
import { TuitionService } from "./tuition.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/management-packages")
export class TuitionAdminController {
  constructor(private readonly tuition: TuitionService) {}

  @Get()
  packages() {
    return this.tuition.adminListPackages();
  }

  @Get("subscriptions")
  subscriptions() {
    return this.tuition.adminListSubscriptions();
  }

  @Post()
  createPackage(@Body() dto: CreateManagementPackageDto) {
    return this.tuition.adminCreatePackage(dto);
  }

  @Patch(":id")
  updatePackage(
    @Param("id") id: string,
    @Body() dto: UpdateManagementPackageDto,
  ) {
    return this.tuition.adminUpdatePackage(id, dto);
  }

  @Delete(":id")
  removePackage(@Param("id") id: string) {
    return this.tuition.adminRemovePackage(id);
  }
}
