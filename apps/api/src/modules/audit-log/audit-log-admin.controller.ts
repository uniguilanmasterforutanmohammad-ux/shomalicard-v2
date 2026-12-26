import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { AuditLogService } from "./audit-log.service";
import {
  QueryAuditLogDto,
  UpdateAuditLogSettingsDto,
} from "./dto/audit-log.dto";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/audit-log")
export class AuditLogAdminController {
  constructor(private readonly auditLog: AuditLogService) {}

  @Get()
  list(@Query() query: QueryAuditLogDto) {
    return this.auditLog.list(query);
  }

  @Get("export")
  async export(
    @Query() query: QueryAuditLogDto,
    @Res() res: Response,
  ): Promise<void> {
    const csv = await this.auditLog.exportCsv(query);
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="audit-log-${stamp}.csv"`,
    );
    res.send(csv);
  }

  @Get("settings")
  settings() {
    return this.auditLog.getSettings();
  }

  @Patch("settings")
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateAuditLogSettingsDto,
  ) {
    return this.auditLog.updateSettings(dto, user.sub);
  }

  @Post("cleanup")
  cleanup() {
    return this.auditLog.cleanupExpired();
  }
}
