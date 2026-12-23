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
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { BusinessAdminsService } from "./business-admins.service";
import {
  InviteBusinessAdminDto,
  UpdateBusinessAdminDto,
} from "./dto/business-admin.dto";

@UseGuards(JwtAuthGuard)
@Controller("businesses/mine/:businessId/admins")
export class BusinessAdminsController {
  constructor(private readonly admins: BusinessAdminsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
  ) {
    return this.admins.list(user.sub, businessId);
  }

  @Post()
  invite(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: InviteBusinessAdminDto,
  ) {
    return this.admins.invite(user.sub, businessId, dto);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
    @Body() dto: UpdateBusinessAdminDto,
  ) {
    return this.admins.update(user.sub, businessId, id, dto);
  }

  @Delete(":id")
  revoke(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
  ) {
    return this.admins.revoke(user.sub, businessId, id);
  }
}
