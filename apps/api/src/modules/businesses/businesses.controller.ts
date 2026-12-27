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
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { BusinessesService } from "./businesses.service";
import { CreateBusinessDto } from "./dto/create-business.dto";
import { QueryBusinessesDto } from "./dto/query-businesses.dto";
import { CreateBusinessReportDto } from "./dto/report-business.dto";
import { RecordBusinessClickDto } from "./dto/record-business-click.dto";
import { UpdateBusinessDto } from "./dto/update-business.dto";

@Controller("businesses")
export class BusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  findAll(
    @Query() query: QueryBusinessesDto,
    @CurrentUser() user: AuthUser | null,
  ) {
    return this.businesses.findAll(query, user?.sub);
  }

  @Get("map")
  map(
    @Query("cityId") cityId?: string,
    @Query("categoryId") categoryId?: string,
    @Query("search") search?: string,
    @Query("limit") limit?: string,
  ) {
    return this.businesses.mapList({
      cityId,
      categoryId,
      search,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine")
  findMine(@CurrentUser() user: AuthUser) {
    return this.businesses.findMine(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine/liked")
  findMineLiked(@CurrentUser() user: AuthUser) {
    return this.businesses.listLikedBusinesses(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine/saved")
  findMineSaved(@CurrentUser() user: AuthUser) {
    return this.businesses.listSavedBusinesses(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine/:id/dashboard")
  findMineDashboard(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.businesses.findMineDashboard(user.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine/:id/access")
  findMineAccess(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.businesses.findMineAccess(user.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine/:id")
  findMineById(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.businesses.findMineById(user.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBusinessDto) {
    return this.businesses.create(user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("mine/:id")
  updateMine(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businesses.updateMine(user.sub, id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("mine/:id")
  removeMine(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.businesses.removeMine(user.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(":identifier/save")
  save(
    @CurrentUser() user: AuthUser,
    @Param("identifier") identifier: string,
  ) {
    return this.businesses.save(user.sub, identifier);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(":identifier/save")
  unsave(
    @CurrentUser() user: AuthUser,
    @Param("identifier") identifier: string,
  ) {
    return this.businesses.unsave(user.sub, identifier);
  }

  @UseGuards(JwtAuthGuard)
  @Post(":identifier/like")
  like(
    @CurrentUser() user: AuthUser,
    @Param("identifier") identifier: string,
  ) {
    return this.businesses.like(user.sub, identifier);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(":identifier/like")
  unlike(
    @CurrentUser() user: AuthUser,
    @Param("identifier") identifier: string,
  ) {
    return this.businesses.unlike(user.sub, identifier);
  }

  @UseGuards(JwtAuthGuard)
  @Post(":identifier/reports")
  report(
    @CurrentUser() user: AuthUser,
    @Param("identifier") identifier: string,
    @Body() dto: CreateBusinessReportDto,
  ) {
    return this.businesses.report(user.sub, identifier, dto);
  }

  @Post(":identifier/click")
  click(
    @Param("identifier") identifier: string,
    @Body() dto: RecordBusinessClickDto,
  ) {
    return this.businesses.recordClick(identifier, dto);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get(":slug")
  findOne(
    @Param("slug") slug: string,
    @Query("view") view?: string,
    @CurrentUser() user?: AuthUser | null,
  ) {
    const normalized =
      view === "card" || view === "biolink" ? view : "business";
    return this.businesses.findOne(slug, normalized, user?.sub);
  }
}
