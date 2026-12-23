import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  ChatConversationStatus,
  Prisma,
  SupportAuthorRole,
  SupportTicketPriority,
  SupportTicketStatus,
} from "../../generated/prisma/client";
import { NotificationsService } from "../notifications/notifications.service";
import {
  CreateChatDto,
  CreateTicketDto,
  QueryChatsDto,
  QueryTicketsDto,
  SendChatMessageDto,
} from "./dto/support.dto";

const ticketListSelect = {
  id: true,
  subject: true,
  category: true,
  priority: true,
  status: true,
  lastMessageAt: true,
  closedAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { messages: true } },
} as const;

@Injectable()
export class SupportService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Closing a chat moves it to the archive. Backfill any conversations that
   * were closed before this rule existed so they show up in archive tabs.
   */
  async onModuleInit(): Promise<void> {
    await this.prisma.chatConversation.updateMany({
      where: {
        status: ChatConversationStatus.CLOSED,
        archivedAt: null,
      },
      data: { archivedAt: new Date() },
    });
  }

  // -------------------------------------------------------------------------
  // Tickets — user
  // -------------------------------------------------------------------------

  async createTicket(userId: string, dto: CreateTicketDto) {
    const subject = dto.subject.trim();
    const body = dto.message.trim();
    if (!subject || !body) {
      throw new BadRequestException("موضوع و متن تیکت الزامی است");
    }
    return this.prisma.supportTicket.create({
      data: {
        userId,
        subject,
        category: dto.category?.trim() || "GENERAL",
        priority: (dto.priority ?? "NORMAL") as SupportTicketPriority,
        lastMessageAt: new Date(),
        messages: {
          create: {
            authorId: userId,
            authorRole: SupportAuthorRole.USER,
            body,
          },
        },
      },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
  }

  async listMyTickets(userId: string, query: QueryTicketsDto) {
    return this.listTickets({ ...query, userId });
  }

  async getMyTicket(userId: string, id: string) {
    return this.getTicket(id, userId);
  }

  async replyMyTicket(userId: string, id: string, dto: SendChatMessageDto) {
    return this.replyTicket(id, userId, SupportAuthorRole.USER, dto.body, false);
  }

  async archiveMyTicket(userId: string, id: string) {
    const ticket = await this.requireTicket(id, userId);
    if (ticket.status !== SupportTicketStatus.CLOSED) {
      throw new BadRequestException(
        "فقط تیکت‌های بسته‌شده قابل آرشیو هستند",
      );
    }
    return this.prisma.supportTicket.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  // -------------------------------------------------------------------------
  // Tickets — admin
  // -------------------------------------------------------------------------

  async listAdminTickets(query: QueryTicketsDto) {
    return this.listTickets(query);
  }

  async getAdminTicket(id: string) {
    return this.getTicket(id);
  }

  async replyAdminTicket(adminId: string, id: string, dto: SendChatMessageDto) {
    return this.replyTicket(
      id,
      adminId,
      SupportAuthorRole.ADMIN,
      dto.body,
      true,
    );
  }

  async closeTicket(adminId: string, id: string) {
    await this.requireTicket(id);
    return this.prisma.supportTicket.update({
      where: { id },
      data: {
        status: SupportTicketStatus.CLOSED,
        closedAt: new Date(),
        closedBy: adminId,
      },
    });
  }

  async archiveTicket(id: string) {
    await this.requireTicket(id);
    return this.prisma.supportTicket.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  private async listTickets(
    query: QueryTicketsDto & { userId?: string },
  ) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 100);
    const archived =
      query.archived === "1" || query.archived === "true";
    const where: Prisma.SupportTicketWhereInput = {
      ...(query.userId ? { userId: query.userId } : {}),
      ...(archived
        ? { archivedAt: { not: null } }
        : { archivedAt: null }),
    };
    if (query.status) {
      where.status = query.status as SupportTicketStatus;
    }
    if (query.search) {
      where.OR = [
        { subject: { contains: query.search, mode: "insensitive" } },
        ...(query.userId
          ? []
          : [
              {
                user: {
                  OR: [
                    {
                      fullName: {
                        contains: query.search,
                        mode: "insensitive" as const,
                      },
                    },
                    { phone: { contains: query.search } },
                    { nationalId: { contains: query.search } },
                  ],
                },
              },
            ]),
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.supportTicket.findMany({
        where,
        orderBy: { lastMessageAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          ...ticketListSelect,
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.supportTicket.count({ where }),
    ]);
    return {
      items: items.map(({ _count, ...ticket }) => ({
        ...ticket,
        messageCount: _count.messages,
      })),
      total,
      page,
      pageSize,
    };
  }

  private async getTicket(id: string, userId?: string) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id, ...(userId ? { userId } : {}) },
      include: {
        user: {
          select: { id: true, fullName: true, phone: true, email: true },
        },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!ticket) {
      throw new NotFoundException("تیکت یافت نشد");
    }
    return ticket;
  }

  private async replyTicket(
    id: string,
    authorId: string,
    role: SupportAuthorRole,
    body: string,
    isAdmin: boolean,
  ) {
    const ticket = await this.requireTicket(id, isAdmin ? undefined : authorId);
    if (ticket.status === SupportTicketStatus.CLOSED) {
      throw new BadRequestException("این تیکت بسته شده است");
    }
    const text = body.trim();
    if (!text) {
      throw new BadRequestException("متن پاسخ الزامی است");
    }
    const [message] = await this.prisma.$transaction([
      this.prisma.supportTicketMessage.create({
        data: { ticketId: id, authorId, authorRole: role, body: text },
      }),
      this.prisma.supportTicket.update({
        where: { id },
        data: {
          lastMessageAt: new Date(),
          status: isAdmin
            ? SupportTicketStatus.ANSWERED
            : SupportTicketStatus.OPEN,
        },
      }),
    ]);
    if (isAdmin) {
      await this.notifications.emit("ticket.replied", ticket.userId, {
        message: `پاسخ جدیدی برای تیکت «${ticket.subject}» ثبت شد.`,
        link: "/dashboard/support",
        ticketId: ticket.id,
        subject: ticket.subject,
      });
    }
    return message;
  }

  private async requireTicket(id: string, userId?: string) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id, ...(userId ? { userId } : {}) },
      select: { id: true, userId: true, subject: true, status: true },
    });
    if (!ticket) {
      throw new NotFoundException("تیکت یافت نشد");
    }
    return ticket;
  }

  // -------------------------------------------------------------------------
  // Live chat — user
  // -------------------------------------------------------------------------

  async getMyActiveChat(userId: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: {
        userId,
        status: ChatConversationStatus.OPEN,
        archivedAt: null,
      },
      orderBy: { lastMessageAt: "desc" },
    });
    if (!conversation) {
      return null;
    }
    return this.getChat(conversation.id, userId);
  }

  async createChat(userId: string, dto: CreateChatDto) {
    const existing = await this.prisma.chatConversation.findFirst({
      where: {
        userId,
        status: ChatConversationStatus.OPEN,
        archivedAt: null,
      },
      orderBy: { lastMessageAt: "desc" },
    });
    if (existing) {
      if (dto.message?.trim()) {
        await this.sendChatMessage(existing.id, userId, false, {
          body: dto.message,
        });
      }
      return this.getChat(existing.id, userId);
    }
    const message = dto.message?.trim();
    const conversation = await this.prisma.chatConversation.create({
      data: {
        userId,
        subject: dto.subject?.trim() || null,
        lastMessageAt: new Date(),
        unreadForAdmin: message ? 1 : 0,
        ...(message
          ? {
              messages: {
                create: {
                  senderId: userId,
                  senderRole: SupportAuthorRole.USER,
                  body: message,
                },
              },
            }
          : {}),
      },
    });
    if (message) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { fullName: true },
      });
      await this.notifications.notifyAdmins({
        title: "گفتگوی پشتیبانی جدید",
        body: `${user?.fullName ?? "کاربر"}: ${message.slice(0, 180)}`,
        link: "/admin/support",
        metadata: { conversationId: conversation.id },
      });
    }
    return this.getChat(conversation.id, userId);
  }

  async getMyChat(userId: string, id: string) {
    return this.getChat(id, userId);
  }

  async sendMyChatMessage(
    userId: string,
    id: string,
    dto: SendChatMessageDto,
  ) {
    return this.sendChatMessage(id, userId, false, dto);
  }

  async listMyArchivedChats(userId: string, query: QueryChatsDto) {
    return this.listChats({ ...query, userId, archived: "1" });
  }

  async archiveMyChat(userId: string, id: string) {
    const conversation = await this.requireChat(id, userId);
    if (conversation.status !== ChatConversationStatus.CLOSED) {
      throw new BadRequestException(
        "فقط گفتگوهای بسته‌شده قابل آرشیو هستند",
      );
    }
    return this.prisma.chatConversation.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  async myChatUnreadCount(userId: string) {
    const result = await this.prisma.chatConversation.aggregate({
      where: {
        userId,
        status: ChatConversationStatus.OPEN,
        archivedAt: null,
      },
      _sum: { unreadForUser: true },
    });
    return { count: result._sum.unreadForUser ?? 0 };
  }

  // -------------------------------------------------------------------------
  // Live chat — admin
  // -------------------------------------------------------------------------

  async listAdminChats(query: QueryChatsDto) {
    return this.listChats(query);
  }

  async getAdminChat(id: string) {
    return this.getChat(id);
  }

  async sendAdminChatMessage(
    adminId: string,
    id: string,
    dto: SendChatMessageDto,
  ) {
    return this.sendChatMessage(id, adminId, true, dto);
  }

  async closeChat(adminId: string, id: string) {
    await this.requireChat(id);
    return this.prisma.chatConversation.update({
      where: { id },
      data: {
        status: ChatConversationStatus.CLOSED,
        closedAt: new Date(),
        closedBy: adminId,
        archivedAt: new Date(),
      },
    });
  }

  async archiveChat(id: string) {
    await this.requireChat(id);
    return this.prisma.chatConversation.update({
      where: { id },
      data: { archivedAt: new Date() },
    });
  }

  private async listChats(
    query: QueryChatsDto & { userId?: string },
  ) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 100);
    const archived =
      query.archived === "1" || query.archived === "true";
    const where: Prisma.ChatConversationWhereInput = {
      ...(query.userId ? { userId: query.userId } : {}),
      ...(archived
        ? { archivedAt: { not: null } }
        : { archivedAt: null }),
    };
    if (query.status) {
      where.status = query.status as ChatConversationStatus;
    }
    if (query.search) {
      where.OR = [
        { subject: { contains: query.search, mode: "insensitive" } },
        ...(query.userId
          ? []
          : [
              {
                user: {
                  OR: [
                    {
                      fullName: {
                        contains: query.search,
                        mode: "insensitive" as const,
                      },
                    },
                    { phone: { contains: query.search } },
                    { nationalId: { contains: query.search } },
                  ],
                },
              },
            ]),
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.chatConversation.findMany({
        where,
        orderBy: { lastMessageAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: { id: true, fullName: true, phone: true, email: true },
          },
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      }),
      this.prisma.chatConversation.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  private async getChat(id: string, userId?: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id, ...(userId ? { userId } : {}) },
      include: {
        user: {
          select: { id: true, fullName: true, phone: true, email: true },
        },
        messages: { orderBy: { createdAt: "asc" }, take: 300 },
      },
    });
    if (!conversation) {
      throw new NotFoundException("گفتگو یافت نشد");
    }
    if (userId) {
      if (conversation.unreadForUser > 0) {
        await this.prisma.chatConversation.update({
          where: { id },
          data: { unreadForUser: 0 },
        });
      }
    } else if (conversation.unreadForAdmin > 0) {
      await this.prisma.chatConversation.update({
        where: { id },
        data: { unreadForAdmin: 0 },
      });
    }
    return conversation;
  }

  private async sendChatMessage(
    id: string,
    senderId: string,
    isAdmin: boolean,
    dto: SendChatMessageDto,
  ) {
    const conversation = await this.requireChat(
      id,
      isAdmin ? undefined : senderId,
    );
    if (conversation.status === ChatConversationStatus.CLOSED) {
      throw new BadRequestException("این گفتگو بسته شده است");
    }
    if (conversation.archivedAt) {
      throw new ForbiddenException("این گفتگو آرشیو شده است");
    }
    const body = dto.body.trim();
    if (!body) {
      throw new BadRequestException("متن پیام الزامی است");
    }
    const [message] = await this.prisma.$transaction([
      this.prisma.chatMessage.create({
        data: {
          conversationId: id,
          senderId,
          senderRole: isAdmin
            ? SupportAuthorRole.ADMIN
            : SupportAuthorRole.USER,
          body,
        },
      }),
      this.prisma.chatConversation.update({
        where: { id },
        data: {
          lastMessageAt: new Date(),
          ...(isAdmin
            ? { unreadForUser: { increment: 1 } }
            : { unreadForAdmin: { increment: 1 } }),
        },
      }),
    ]);
    if (isAdmin) {
      await this.notifications.emit("chat.message", conversation.userId, {
        message: body.slice(0, 180),
        link: "/dashboard/support",
        conversationId: id,
      });
    } else {
      const user = await this.prisma.user.findUnique({
        where: { id: conversation.userId },
        select: { fullName: true },
      });
      await this.notifications.notifyAdmins({
        title: "پیام جدید پشتیبانی آنلاین",
        body: `${user?.fullName ?? "کاربر"}: ${body.slice(0, 180)}`,
        link: "/admin/support",
        metadata: { conversationId: id },
      });
    }
    return message;
  }

  private async requireChat(id: string, userId?: string) {
    const conversation = await this.prisma.chatConversation.findFirst({
      where: { id, ...(userId ? { userId } : {}) },
      select: {
        id: true,
        userId: true,
        status: true,
        archivedAt: true,
      },
    });
    if (!conversation) {
      throw new NotFoundException("گفتگو یافت نشد");
    }
    return conversation;
  }
}
