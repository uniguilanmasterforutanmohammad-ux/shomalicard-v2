import {
  Body,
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
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import {
  QueryChatsDto,
  QueryTicketsDto,
  ReplyTicketDto,
  SendChatMessageDto,
} from "./dto/support.dto";
import { SupportService } from "./support.service";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin/support")
export class SupportAdminController {
  constructor(private readonly support: SupportService) {}

  @Get("tickets")
  tickets(@Query() query: QueryTicketsDto) {
    return this.support.listAdminTickets(query);
  }

  @Get("tickets/:id")
  ticket(@Param("id") id: string) {
    return this.support.getAdminTicket(id);
  }

  @Post("tickets/:id/messages")
  reply(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: ReplyTicketDto,
  ) {
    return this.support.replyAdminTicket(user.sub, id, dto);
  }

  @Post("tickets/:id/close")
  close(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.support.closeTicket(user.sub, id);
  }

  @Post("tickets/:id/archive")
  archive(@Param("id") id: string) {
    return this.support.archiveTicket(id);
  }

  @Get("chats")
  chats(@Query() query: QueryChatsDto) {
    return this.support.listAdminChats(query);
  }

  @Get("chats/:id")
  chat(@Param("id") id: string) {
    return this.support.getAdminChat(id);
  }

  @Post("chats/:id/messages")
  send(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.support.sendAdminChatMessage(user.sub, id, dto);
  }

  @Post("chats/:id/close")
  closeChat(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.support.closeChat(user.sub, id);
  }

  @Post("chats/:id/archive")
  archiveChat(@Param("id") id: string) {
    return this.support.archiveChat(id);
  }
}
