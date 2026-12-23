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
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import {
  CreateChatDto,
  CreateTicketDto,
  QueryChatsDto,
  QueryTicketsDto,
  ReplyTicketDto,
  SendChatMessageDto,
} from "./dto/support.dto";
import { SupportService } from "./support.service";

@UseGuards(JwtAuthGuard)
@Controller("me/support")
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get("tickets")
  tickets(@CurrentUser() user: AuthUser, @Query() query: QueryTicketsDto) {
    return this.support.listMyTickets(user.sub, query);
  }

  @Post("tickets")
  createTicket(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketDto) {
    return this.support.createTicket(user.sub, dto);
  }

  @Get("tickets/:id")
  ticket(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.support.getMyTicket(user.sub, id);
  }

  @Post("tickets/:id/messages")
  replyTicket(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: ReplyTicketDto,
  ) {
    return this.support.replyMyTicket(user.sub, id, dto);
  }

  @Post("tickets/:id/archive")
  archiveTicket(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.support.archiveMyTicket(user.sub, id);
  }

  @Get("chat/unread-count")
  chatUnread(@CurrentUser() user: AuthUser) {
    return this.support.myChatUnreadCount(user.sub);
  }

  @Get("chat/archive")
  archivedChats(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryChatsDto,
  ) {
    return this.support.listMyArchivedChats(user.sub, query);
  }

  @Get("chat")
  activeChat(@CurrentUser() user: AuthUser) {
    return this.support.getMyActiveChat(user.sub);
  }

  @Post("chat")
  createChat(@CurrentUser() user: AuthUser, @Body() dto: CreateChatDto) {
    return this.support.createChat(user.sub, dto);
  }

  @Get("chat/:id")
  chat(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.support.getMyChat(user.sub, id);
  }

  @Post("chat/:id/messages")
  sendChat(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.support.sendMyChatMessage(user.sub, id, dto);
  }

  @Post("chat/:id/archive")
  archiveChat(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.support.archiveMyChat(user.sub, id);
  }
}
