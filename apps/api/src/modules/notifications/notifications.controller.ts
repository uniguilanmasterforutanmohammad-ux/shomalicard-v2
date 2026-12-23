import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import {
  QueryNotificationsDto,
  QueryOutboundMessagesDto,
} from "./dto/notifications.dto";
import { NotificationsService } from "./notifications.service";

@UseGuards(JwtAuthGuard)
@Controller("me/notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryNotificationsDto,
  ) {
    return this.notifications.listNotifications(user.sub, query);
  }

  @Get("unread-count")
  unreadCount(@CurrentUser() user: AuthUser) {
    return this.notifications.unreadCount(user.sub);
  }

  @Get("messages")
  messages(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryOutboundMessagesDto,
  ) {
    return this.notifications.listMyMessages(user.sub, query);
  }

  @Post("read-all")
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user.sub);
  }

  @Post(":id/read")
  read(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.notifications.markRead(user.sub, id);
  }

  @Post(":id/archive")
  archive(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.notifications.archive(user.sub, id);
  }
}
