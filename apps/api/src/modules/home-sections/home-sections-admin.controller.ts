import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { UpdateHomeSectionDto } from "./dto/home-section.dto";
import { HomeSectionsService } from "./home-sections.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/home-sections")
export class HomeSectionsAdminController {
  constructor(private readonly homeSections: HomeSectionsService) {}

  @Get()
  list() {
    return this.homeSections.getAdminSections();
  }

  @Patch(":key")
  update(@Param("key") key: string, @Body() dto: UpdateHomeSectionDto) {
    return this.homeSections.updateAdminSection(key, dto);
  }
}
