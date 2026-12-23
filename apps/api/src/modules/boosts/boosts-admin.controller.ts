import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from "@nestjs/common";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { BoostsService } from "./boosts.service";
import { UpdateBoostPackageDto } from "./dto/boost.dto";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/boosts")
export class BoostsAdminController {
  constructor(private readonly boosts: BoostsService) {}

  @Get("packages")
  packages() {
    return this.boosts.adminListPackages();
  }

  @Patch("packages/:id")
  updatePackage(
    @Param("id") id: string,
    @Body() dto: UpdateBoostPackageDto,
  ) {
    return this.boosts.adminUpdatePackage(id, dto);
  }

  @Get("history")
  history() {
    return this.boosts.adminListHistory();
  }
}
