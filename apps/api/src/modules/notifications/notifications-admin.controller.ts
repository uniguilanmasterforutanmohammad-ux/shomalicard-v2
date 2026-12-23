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
  AttachEventTemplatesDto,
  CreateNotificationEventDto,
  CreateNotificationTemplateDto,
  QueryOutboundMessagesDto,
  UpdateNotificationEventDto,
  UpdateNotificationSettingsDto,
  UpdateNotificationTemplateDto,
} from "./dto/notifications.dto";
import { NotificationsService } from "./notifications.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/notifications")
export class NotificationsAdminController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get("events")
  events() {
    return this.notifications.listEvents();
  }

  @Post("events")
  createEvent(@Body() dto: CreateNotificationEventDto) {
    return this.notifications.createEvent(dto);
  }

  @Patch("events/:id")
  updateEvent(
    @Param("id") id: string,
    @Body() dto: UpdateNotificationEventDto,
  ) {
    return this.notifications.updateEvent(id, dto);
  }

  @Post("events/:id/templates")
  attachTemplates(
    @Param("id") id: string,
    @Body() dto: AttachEventTemplatesDto,
  ) {
    return this.notifications.attachTemplates(id, dto);
  }

  @Get("templates")
  templates(@Query("channel") channel?: string) {
    return this.notifications.listTemplates(channel);
  }

  @Post("templates")
  createTemplate(@Body() dto: CreateNotificationTemplateDto) {
    return this.notifications.createTemplate(dto);
  }

  @Patch("templates/:id")
  updateTemplate(
    @Param("id") id: string,
    @Body() dto: UpdateNotificationTemplateDto,
  ) {
    return this.notifications.updateTemplate(id, dto);
  }

  @Delete("templates/:id")
  deleteTemplate(@Param("id") id: string) {
    return this.notifications.deleteTemplate(id);
  }

  @Get("messages")
  messages(@Query() query: QueryOutboundMessagesDto) {
    return this.notifications.listMessages(query);
  }

  @Get("users/:userId")
  userTimeline(@Param("userId") userId: string) {
    return this.notifications.userTimeline(userId);
  }

  @Get("settings")
  settings() {
    return this.notifications.getSettings();
  }

  @Patch("settings")
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateNotificationSettingsDto,
  ) {
    return this.notifications.updateSettings(dto, user.sub);
  }
}
