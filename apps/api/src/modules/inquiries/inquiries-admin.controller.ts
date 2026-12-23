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
import { UpdateInquiryProviderDto } from "./dto/update-inquiry-provider.dto";
import { UpdateInquiryServiceDto } from "./dto/update-inquiry-service.dto";
import { AddSectionServiceDto } from "./dto/add-section-service.dto";
import { InquiriesService } from "./inquiries.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/inquiries")
export class InquiriesAdminController {
  constructor(private readonly inquiries: InquiriesService) {}

  @Get()
  list() {
    return this.inquiries.listForAdmin();
  }

  @Patch("providers/:id")
  updateProvider(
    @Param("id") id: string,
    @Body() dto: UpdateInquiryProviderDto,
  ) {
    return this.inquiries.updateProvider(id, dto);
  }

  @Patch("services/:id")
  updateService(
    @Param("id") id: string,
    @Body() dto: UpdateInquiryServiceDto,
  ) {
    return this.inquiries.updateService(id, dto);
  }

  @Get("sections")
  sections() {
    return this.inquiries.listSections();
  }

  @Post("sections")
  addSectionService(@Body() dto: AddSectionServiceDto) {
    return this.inquiries.addSectionService(dto.sectionKey, dto.serviceSlug);
  }

  @Delete("sections/:id")
  removeSectionService(@Param("id") id: string) {
    return this.inquiries.removeSectionService(id);
  }
}
