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
  CreatePlatformAccountDto,
  QueryPlatformAccountsDto,
  UpdatePlatformAccountDto,
} from "./dto/platform-account.dto";
import { PlatformAccountsService } from "./platform-accounts.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/platform-accounts")
export class PlatformAccountsController {
  constructor(private readonly accounts: PlatformAccountsService) {}

  @Get()
  list(@Query() query: QueryPlatformAccountsDto) {
    return this.accounts.list(query);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreatePlatformAccountDto) {
    return this.accounts.create(user.sub, dto);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdatePlatformAccountDto,
  ) {
    return this.accounts.update(user.sub, id, dto);
  }

  @Delete(":id")
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.accounts.remove(user.sub, id);
  }

  @Get(":id/reveal")
  reveal(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.accounts.reveal(user.sub, id);
  }

  @Get(":id/auto-login")
  autoLogin(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.accounts.autoLogin(user.sub, id);
  }
}
