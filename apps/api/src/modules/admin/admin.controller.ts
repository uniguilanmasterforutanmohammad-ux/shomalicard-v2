import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import {
  type BusinessStatusInput,
  UpdateBusinessStatusDto,
} from "../businesses/dto/admin-business.dto";
import { UpdateBusinessDto } from "../businesses/dto/update-business.dto";
import { CreateCategoryDto, UpdateCategoryDto } from "../categories/dto/category.dto";
import { CreateCityDto, UpdateCityDto } from "../cities/dto/city.dto";
import { AdminService } from "./admin.service";
import { QueryAdminUsersDto } from "./dto/query-admin-users.dto";
import { ResolveTaxonomyRequestDto } from "./dto/resolve-taxonomy-request.dto";
import { UpdateApprovalDto } from "./dto/update-approval.dto";
import { UpdateBusinessReportDto } from "./dto/update-business-report.dto";
import { UpdateUserStatusDto } from "./dto/update-user-status.dto";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("stats")
  stats() {
    return this.admin.getStats();
  }

  @Get("approvals")
  approvals(
    @Query("type") type?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.admin.listApprovals({
      type,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Patch("approvals/:type/:id")
  updateApproval(
    @CurrentUser() user: AuthUser,
    @Param("type") type: string,
    @Param("id") id: string,
    @Body() dto: UpdateApprovalDto,
  ) {
    return this.admin.updateApproval(type, id, user.sub, dto);
  }

  @Get("users")
  users(@Query() query: QueryAdminUsersDto) {
    return this.admin.listUsers(query);
  }

  @Get("users/:id")
  userDetail(@Param("id") id: string) {
    return this.admin.getUserDetail(id);
  }

  @Patch("users/:id/status")
  updateUserStatus(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.admin.updateUserStatus(id, dto, user.sub);
  }

  @Delete("users/:id")
  deleteUser(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.deleteUser(id, user.sub);
  }

  @Get("businesses")
  businesses(
    @Query("status") status?: BusinessStatusInput,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.admin.listBusinesses({
      status,
      search,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Get("businesses/:id")
  businessDetail(@Param("id") id: string) {
    return this.admin.businessDetail(id);
  }

  @Patch("businesses/:id")
  updateBusiness(@Param("id") id: string, @Body() dto: UpdateBusinessDto) {
    return this.admin.updateBusiness(id, dto);
  }

  @Patch("businesses/:id/status")
  updateBusinessStatus(
    @Param("id") id: string,
    @Body() dto: UpdateBusinessStatusDto,
  ) {
    return this.admin.updateBusinessStatus(id, dto);
  }

  @Delete("businesses/:id")
  deleteBusiness(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.admin.deleteBusiness(id, user.sub);
  }

  @Get("reports")
  reports(
    @Query("status") status?: string,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    return this.admin.listReports({
      status,
      search,
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  @Patch("reports/:id")
  updateReport(
    @Param("id") id: string,
    @Body() dto: UpdateBusinessReportDto,
  ) {
    return this.admin.updateReportStatus(id, dto);
  }

  @Get("categories")
  categories() {
    return this.admin.listCategories();
  }

  @Post("categories")
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.admin.createCategory(dto);
  }

  @Patch("categories/:id")
  updateCategory(@Param("id") id: string, @Body() dto: UpdateCategoryDto) {
    return this.admin.updateCategory(id, dto);
  }

  @Delete("categories/:id")
  removeCategory(@Param("id") id: string) {
    return this.admin.removeCategory(id);
  }

  @Get("cities")
  cities() {
    return this.admin.listCities();
  }

  @Post("cities")
  createCity(@Body() dto: CreateCityDto) {
    return this.admin.createCity(dto);
  }

  @Patch("cities/:id")
  updateCity(@Param("id") id: string, @Body() dto: UpdateCityDto) {
    return this.admin.updateCity(id, dto);
  }

  @Delete("cities/:id")
  removeCity(@Param("id") id: string) {
    return this.admin.removeCity(id);
  }

  @Get("taxonomy-requests")
  taxonomyRequests(
    @Query("type") type?: string,
    @Query("status") status?: string,
  ) {
    return this.admin.listTaxonomyRequests({ type, status });
  }

  @Patch("taxonomy-requests/:id")
  resolveTaxonomyRequest(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: ResolveTaxonomyRequestDto,
  ) {
    return this.admin.resolveTaxonomyRequest(user.sub, id, dto);
  }
}
