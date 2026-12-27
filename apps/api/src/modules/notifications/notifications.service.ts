import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { MailService } from "../../common/mail/mail.service";
import { PrismaService } from "../../common/prisma/prisma.service";
import { SmsService } from "../../common/sms/sms.service";
import {
  AuditLogCategory,
  NotificationBillingStatus,
  NotificationChannel,
  OutboundMessageStatus,
  Prisma,
  WalletTransactionType,
} from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import { WalletService } from "../wallet/wallet.service";
import {
  AttachEventTemplatesDto,
  CreateNotificationEventDto,
  CreateNotificationTemplateDto,
  QueryNotificationsDto,
  QueryOutboundMessagesDto,
  UpdateNotificationEventDto,
  UpdateNotificationSettingsDto,
  UpdateNotificationTemplateDto,
} from "./dto/notifications.dto";
import {
  renderPositional,
  renderTemplate,
  resolveTemplateArg,
} from "./notifications.template";

const SETTING_ID = "default";

const DEFAULT_EVENTS = [
  {
    key: "inquiry.identity.success",
    title: "استعلام هویتی موفق",
    description: "پس از موفقیت استعلام هویت کاربر ارسال می‌شود.",
    category: "INQUIRY",
  },
  {
    key: "inquiry.shahkar.success",
    title: "استعلام شاهکار موفق",
    description: "پس از تأیید تطابق شماره موبایل و کد ملی.",
    category: "INQUIRY",
  },
  {
    key: "inquiry.card.success",
    title: "استعلام کارت بانکی موفق",
    description: "پس از تأیید کارت بانکی کاربر.",
    category: "INQUIRY",
  },
  {
    key: "inquiry.license.success",
    title: "استعلام مجوز شغلی موفق",
    description: "پس از تأیید مجوز شغلی کاربر.",
    category: "INQUIRY",
  },
  {
    key: "business.approved",
    title: "تأیید کسب‌وکار",
    description: "زمانی که ادمین کسب‌وکار را تأیید می‌کند.",
    category: "BUSINESS",
  },
  {
    key: "business.rejected",
    title: "رد کسب‌وکار",
    description: "زمانی که ادمین کسب‌وکار را رد می‌کند.",
    category: "BUSINESS",
  },
  {
    key: "post.approved",
    title: "تأیید پست کسب‌وکار",
    description: "زمانی که ادمین پست کسب‌وکار را تأیید و منتشر می‌کند.",
    category: "BUSINESS",
  },
  {
    key: "post.rejected",
    title: "رد پست کسب‌وکار",
    description: "زمانی که ادمین پست کسب‌وکار را رد می‌کند.",
    category: "BUSINESS",
  },
  {
    key: "business.admin.invited",
    title: "دعوت به مدیریت کسب‌وکار",
    description: "زمانی که مالک کسب‌وکار شما را به‌عنوان ادمین دعوت می‌کند.",
    category: "BUSINESS",
  },
  {
    key: "business.admin.activated",
    title: "فعال‌شدن دسترسی ادمین کسب‌وکار",
    description: "زمانی که دسترسی ادمین واگذارشدهٔ کسب‌وکار فعال می‌شود.",
    category: "BUSINESS",
  },
  {
    key: "business.admin.revoked",
    title: "لغو دسترسی ادمین کسب‌وکار",
    description: "زمانی که دسترسی ادمین واگذارشدهٔ کسب‌وکار لغو می‌شود.",
    category: "BUSINESS",
  },
  {
    key: "user.registered",
    title: "ثبت‌نام کاربر",
    description: "پس از ایجاد حساب کاربری جدید.",
    category: "ACCOUNT",
  },
  {
    key: "wallet.topup",
    title: "شارژ کیف پول",
    description: "پس از موفقیت شارژ کیف پول.",
    category: "WALLET",
  },
  {
    key: "banner.cost.extra",
    title: "کسر مابه‌التفاوت هزینه بنر تبلیغاتی",
    description:
      "زمانی که هزینه واقعی ساخت بنر از حداقل قیمت و برآورد اولیه بیشتر شود.",
    category: "WALLET",
  },
  {
    key: "ticket.replied",
    title: "پاسخ جدید پشتیبانی",
    description: "زمانی که ادمین به تیکت پاسخ می‌دهد.",
    category: "SUPPORT",
  },
  {
    key: "chat.message",
    title: "پیام جدید پشتیبانی آنلاین",
    description: "زمانی که ادمین در گفتگوی آنلاین پیام می‌فرستد.",
    category: "SUPPORT",
  },
] as const;

export interface NotificationEventContext {
  message?: string;
  link?: string;
  [key: string]: unknown;
}

function parseTemplateVariables(value: Prisma.JsonValue | null): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly sms: SmsService,
    private readonly mail: MailService,
    private readonly auditLog: AuditLogService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.ensureDefaultEvents();
    await this.migrateTemplateChannels();
    this.timer = setInterval(() => {
      void this.processDueBilling();
    }, 60_000);
    this.timer.unref();
    setTimeout(() => {
      void this.processDueBilling();
    }, 10_000).unref();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  /**
   * Legacy templates had a single `channel`. Attachments now carry per-event
   * `sendSms`/`sendEmail` flags, so one-time migration flips legacy EMAIL
   * attachments to email-only and normalizes the template channel.
   */
  private async migrateTemplateChannels(): Promise<void> {
    try {
      // Security best practice (OWASP SQL injection defense): use the tagged
      // template `$executeRaw` (no string-form query API) so no value can ever
      // be concatenated into the SQL, even though these statements are static.
      await this.prisma.$executeRaw`
         UPDATE notification_event_templates et
         SET "sendSms" = false, "sendEmail" = true
         FROM notification_templates t
         WHERE et."templateId" = t.id
           AND t.channel = 'EMAIL'
           AND et."sendSms" = true
           AND et."sendEmail" = false`;
      await this.prisma.$executeRaw`
         UPDATE notification_templates SET channel = 'SMS' WHERE channel = 'EMAIL'`;
    } catch (error) {
      this.logger.warn(`Template channel migration skipped: ${String(error)}`);
    }
  }

  // -------------------------------------------------------------------------
  // Settings & catalog
  // -------------------------------------------------------------------------

  async getSettings() {
    const existing = await this.prisma.notificationSetting.findUnique({
      where: { id: SETTING_ID },
    });
    if (existing) {
      return existing;
    }
    try {
      return await this.prisma.notificationSetting.create({
        data: { id: SETTING_ID },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return this.prisma.notificationSetting.findUniqueOrThrow({
          where: { id: SETTING_ID },
        });
      }
      throw error;
    }
  }

  async updateSettings(dto: UpdateNotificationSettingsDto, adminId: string) {
    const current = await this.getSettings();
    return this.prisma.notificationSetting.update({
      where: { id: SETTING_ID },
      data: {
        smsEnabled: dto.smsEnabled ?? current.smsEnabled,
        emailEnabled: dto.emailEnabled ?? current.emailEnabled,
        smsPrice: dto.smsPrice ?? current.smsPrice,
        emailPrice: dto.emailPrice ?? current.emailPrice,
        billingDelayMinutes:
          dto.billingDelayMinutes ?? current.billingDelayMinutes,
        stopSmsOnNegative:
          dto.stopSmsOnNegative ?? current.stopSmsOnNegative,
        stopEmailOnNegative:
          dto.stopEmailOnNegative ?? current.stopEmailOnNegative,
        updatedBy: adminId,
      },
    });
  }

  private async ensureDefaultEvents(): Promise<void> {
    for (const event of DEFAULT_EVENTS) {
      await this.prisma.notificationEvent.upsert({
        where: { key: event.key },
        update: {},
        create: event,
      });
    }
  }

  async listEvents() {
    return this.prisma.notificationEvent.findMany({
      orderBy: [{ category: "asc" }, { title: "asc" }],
      include: {
        templates: {
          orderBy: { sortOrder: "asc" },
          include: { template: true },
        },
      },
    });
  }

  async createEvent(dto: CreateNotificationEventDto) {
    const key = dto.key.trim();
    if (!/^[a-z0-9._-]+$/i.test(key)) {
      throw new BadRequestException(
        "کلید رویداد فقط می‌تواند شامل حروف، عدد، نقطه، خط تیره و زیرخط باشد",
      );
    }
    return this.prisma.notificationEvent.create({
      data: {
        key,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        category: dto.category?.trim() || "GENERAL",
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateEvent(id: string, dto: UpdateNotificationEventDto) {
    await this.requireEvent(id);
    return this.prisma.notificationEvent.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        description:
          dto.description === undefined
            ? undefined
            : dto.description.trim() || null,
        category: dto.category?.trim(),
        isActive: dto.isActive,
      },
    });
  }

  async listTemplates(channel?: string) {
    return this.prisma.notificationTemplate.findMany({
      where:
        channel === "SMS" || channel === "EMAIL"
          ? { channel: channel as NotificationChannel }
          : {},
      orderBy: { createdAt: "desc" },
    });
  }

  async createTemplate(dto: CreateNotificationTemplateDto) {
    const bodyId = dto.bodyId?.trim() || null;
    const variables = (dto.variables ?? [])
      .map((item) => item.trim())
      .filter(Boolean);
    return this.prisma.notificationTemplate.create({
      data: {
        name: dto.name?.trim() || (bodyId ? `SMS ${bodyId}` : "قالب بدون نام"),
        channel: dto.channel as NotificationChannel,
        subject: dto.subject?.trim() || null,
        body: dto.body,
        bodyId,
        variables: variables.length
          ? (variables as Prisma.InputJsonValue)
          : Prisma.DbNull,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateTemplate(id: string, dto: UpdateNotificationTemplateDto) {
    const existing = await this.prisma.notificationTemplate.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException("قالب یافت نشد");
    }
    const variables =
      dto.variables === undefined
        ? undefined
        : dto.variables.map((item) => item.trim()).filter(Boolean);
    return this.prisma.notificationTemplate.update({
      where: { id },
      data: {
        name: dto.name?.trim() || undefined,
        channel: dto.channel as NotificationChannel | undefined,
        subject:
          dto.subject === undefined ? undefined : dto.subject.trim() || null,
        body: dto.body,
        bodyId:
          dto.bodyId === undefined ? undefined : dto.bodyId.trim() || null,
        variables:
          variables === undefined
            ? undefined
            : variables.length
              ? (variables as Prisma.InputJsonValue)
              : Prisma.DbNull,
        isActive: dto.isActive,
      },
    });
  }

  async deleteTemplate(id: string) {
    const existing = await this.prisma.notificationTemplate.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException("قالب یافت نشد");
    }
    await this.prisma.notificationTemplate.delete({ where: { id } });
    return { success: true };
  }

  /**
   * Creates an in-app notification for every active admin (no SMS/email).
   * Used when a user sends a support chat message so the admin bell lights up.
   */
  async notifyAdmins(input: {
    title: string;
    body: string;
    link?: string;
    eventKey?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      const admins = await this.prisma.user.findMany({
        where: { role: "ADMIN", deletedAt: null },
        select: { id: true },
      });
      if (admins.length === 0) {
        return;
      }
      await this.prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          eventKey: input.eventKey ?? "admin.support.message",
          title: input.title,
          body: input.body,
          link: input.link ?? null,
          metadata: toJson(input.metadata ?? {}),
        })),
      });
    } catch (error) {
      this.logger.error(`Admin notification failed: ${String(error)}`);
    }
  }

  async attachTemplates(eventId: string, dto: AttachEventTemplatesDto) {
    await this.requireEvent(eventId);
    const byId = new Map<
      string,
      { templateId: string; sendSms: boolean; sendEmail: boolean }
    >();
    for (const item of dto.templates) {
      const existing = byId.get(item.templateId);
      byId.set(item.templateId, {
        templateId: item.templateId,
        sendSms: (existing?.sendSms ?? false) || (item.sendSms ?? true),
        sendEmail: (existing?.sendEmail ?? false) || (item.sendEmail ?? false),
      });
    }
    const items = Array.from(byId.values());
    const unique = Array.from(new Set(items.map((item) => item.templateId)));
    if (unique.length > 0) {
      const count = await this.prisma.notificationTemplate.count({
        where: { id: { in: unique } },
      });
      if (count !== unique.length) {
        throw new BadRequestException("یکی از قالب‌های انتخاب‌شده یافت نشد");
      }
    }
    await this.prisma.$transaction([
      this.prisma.notificationEventTemplate.deleteMany({
        where: { eventId },
      }),
      ...(items.length
        ? [
            this.prisma.notificationEventTemplate.createMany({
              data: items.map((item, index) => ({
                eventId,
                templateId: item.templateId,
                sendSms: item.sendSms,
                sendEmail: item.sendEmail,
                sortOrder: index,
              })),
            }),
          ]
        : []),
    ]);
    return this.listEvents();
  }

  // -------------------------------------------------------------------------
  // Emit (called by feature modules)
  // -------------------------------------------------------------------------

  async emit(
    eventKey: string,
    userId: string,
    context: NotificationEventContext = {},
  ): Promise<void> {
    try {
      const [user, event, settings] = await Promise.all([
        this.prisma.user.findFirst({
          where: { id: userId, deletedAt: null },
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
          },
        }),
        this.prisma.notificationEvent.findUnique({
          where: { key: eventKey },
          include: {
            templates: {
              orderBy: { sortOrder: "asc" },
              include: { template: true },
            },
          },
        }),
        this.getSettings(),
      ]);
      if (!user) {
        return;
      }
      const title = event?.title ?? eventKey;
      const body =
        context.message ??
        event?.description ??
        event?.title ??
        "رویداد جدیدی در حساب شما ثبت شد.";

      await this.prisma.notification.create({
        data: {
          userId,
          eventKey,
          title,
          body,
          link: context.link ?? null,
          metadata: toJson(context),
        },
      });
      await this.auditLog.record({
        category: AuditLogCategory.NOTIFICATION,
        action: "notification.emit",
        summary: `اعلان «${title}» برای کاربر ${user.fullName || user.phone || user.email || userId}`,
        actorId: userId,
        actorLabel: user.fullName || user.phone || user.email || userId,
        targetType: "notification",
        targetId: eventKey,
        targetLabel: title,
        metadata: { eventKey, link: context.link ?? null },
      });

      if (!event?.isActive || event.templates.length === 0) {
        return;
      }

      const wallet = await this.prisma.wallet.findUnique({
        where: { userId },
        select: { balance: true },
      });
      const balance = wallet?.balance ?? 0;

      for (const link of event.templates) {
        const template = link.template;
        if (!template.isActive) {
          continue;
        }
        const channels: NotificationChannel[] = [];
        if (link.sendSms) {
          channels.push(NotificationChannel.SMS);
        }
        if (link.sendEmail) {
          channels.push(NotificationChannel.EMAIL);
        }
        for (const channel of channels) {
          await this.deliverTemplate({
            userId,
            eventKey,
            eventTitle: title,
            channel,
            template,
            user,
            context,
            settings,
            balance,
          });
        }
      }
    } catch (error) {
      this.logger.error(
        `Notification emit failed (${eventKey}/${userId}): ${String(error)}`,
      );
    }
  }

  private async deliverTemplate(input: {
    userId: string;
    eventKey: string;
    eventTitle: string;
    channel: NotificationChannel;
    template: {
      id: string;
      subject: string | null;
      body: string;
      bodyId: string | null;
      variables: Prisma.JsonValue | null;
    };
    user: {
      id: string;
      fullName: string;
      phone: string | null;
      email: string | null;
    };
    context: NotificationEventContext;
    settings: {
      smsEnabled: boolean;
      emailEnabled: boolean;
      smsPrice: number;
      emailPrice: number;
      billingDelayMinutes: number;
      stopSmsOnNegative: boolean;
      stopEmailOnNegative: boolean;
    };
    balance: number;
  }): Promise<void> {
    const isSms = input.channel === NotificationChannel.SMS;
    const recipient = isSms ? input.user.phone : input.user.email;
    const price = isSms ? input.settings.smsPrice : input.settings.emailPrice;
    const enabled = isSms
      ? input.settings.smsEnabled
      : input.settings.emailEnabled;
    const stopOnNegative = isSms
      ? input.settings.stopSmsOnNegative
      : input.settings.stopEmailOnNegative;
    const variables = {
      ...input.context,
      fullName: input.user.fullName,
      phone: input.user.phone ?? "",
      email: input.user.email ?? "",
      eventTitle: input.eventTitle,
    };
    const argKeys = parseTemplateVariables(input.template.variables);
    const args = argKeys.map((key) => resolveTemplateArg(key, variables));
    const rendered = renderTemplate(input.template.body, variables);
    const body = renderPositional(rendered, args);
    const subject = renderTemplate(
      input.template.subject ?? input.eventTitle,
      variables,
    );
    const sharedBodyId = input.template.bodyId?.trim() || null;
    const invoiceNumber = this.generateInvoiceNumber();
    const billingDueAt = new Date(
      Date.now() + input.settings.billingDelayMinutes * 60_000,
    );

    let skipReason: string | null = null;
    if (!enabled) {
      skipReason = isSms
        ? "ارسال پیامک توسط ادمین غیرفعال شده است"
        : "ارسال ایمیل توسط ادمین غیرفعال شده است";
    } else if (!recipient) {
      skipReason = isSms ? "شماره موبایل ثبت نشده است" : "ایمیل ثبت نشده است";
    } else if (stopOnNegative && input.balance < price) {
      skipReason = "موجودی کیف پول کافی نیست و ارسال متوقف شده است";
    }

    const message = await this.prisma.outboundMessage.create({
      data: {
        userId: input.userId,
        channel: input.channel,
        eventKey: input.eventKey,
        templateId: input.template.id,
        recipient: recipient ?? "-",
        subject: isSms ? null : subject,
        body,
        price,
        status: skipReason
          ? OutboundMessageStatus.SKIPPED
          : OutboundMessageStatus.PENDING,
        billingStatus: NotificationBillingStatus.SKIPPED,
        error: skipReason,
        invoiceNumber,
        metadata: toJson({
          eventTitle: input.eventTitle,
          ...(sharedBodyId ? { bodyId: sharedBodyId } : {}),
        }),
      },
    });
    if (skipReason) {
      return;
    }

    try {
      if (isSms) {
        const result =
          sharedBodyId && this.sms.isSharedEnabled
            ? await this.sms.sendShared(sharedBodyId, recipient!, args)
            : await this.sms.send(recipient!, body);
        await this.prisma.outboundMessage.update({
          where: { id: message.id },
          data: {
            status: result.ok
              ? OutboundMessageStatus.SENT
              : OutboundMessageStatus.FAILED,
            provider:
              sharedBodyId && this.sms.isSharedEnabled
                ? "MELIPAYAMAK_SHARED"
                : "SMS",
            providerMessageId: result.providerMessageId ?? null,
            error: result.error ?? null,
            sentAt: result.ok ? new Date() : null,
            billingStatus: result.ok
              ? NotificationBillingStatus.PENDING
              : NotificationBillingStatus.SKIPPED,
            billingDueAt: result.ok ? billingDueAt : null,
          },
        });
      } else {
        await this.mail.sendMessage(recipient!, subject, body);
        await this.prisma.outboundMessage.update({
          where: { id: message.id },
          data: {
            status: OutboundMessageStatus.SENT,
            provider: "SMTP",
            sentAt: new Date(),
            billingStatus: NotificationBillingStatus.PENDING,
            billingDueAt,
          },
        });
      }
    } catch (error) {
      await this.prisma.outboundMessage.update({
        where: { id: message.id },
        data: {
          status: OutboundMessageStatus.FAILED,
          error: String(error).slice(0, 500),
          billingStatus: NotificationBillingStatus.SKIPPED,
        },
      });
    }
  }

  // -------------------------------------------------------------------------
  // User-facing
  // -------------------------------------------------------------------------

  async listNotifications(userId: string, query: QueryNotificationsDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 100);
    const archived =
      query.archived === "1" || query.archived === "true";
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(archived
        ? { archivedAt: { not: null } }
        : { archivedAt: null }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, readAt: null, archivedAt: null },
    });
    return { count };
  }

  async markRead(userId: string, id: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException("اعلان یافت نشد");
    }
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  async archive(userId: string, id: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { archivedAt: new Date(), readAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException("اعلان یافت نشد");
    }
    return { ok: true };
  }

  async listMyMessages(userId: string, query: QueryOutboundMessagesDto) {
    return this.listMessages({ ...query, userId });
  }

  // -------------------------------------------------------------------------
  // Admin-facing
  // -------------------------------------------------------------------------

  async listMessages(
    query: QueryOutboundMessagesDto & { userId?: string },
  ) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where: Prisma.OutboundMessageWhereInput = {};
    if (query.userId) {
      where.userId = query.userId;
    }
    if (query.channel) {
      where.channel = query.channel as NotificationChannel;
    }
    if (query.status) {
      where.status = query.status as OutboundMessageStatus;
    }
    if (query.search) {
      where.OR = [
        { recipient: { contains: query.search } },
        { body: { contains: query.search, mode: "insensitive" } },
        {
          user: {
            OR: [
              { fullName: { contains: query.search, mode: "insensitive" } },
              { phone: { contains: query.search } },
              { email: { contains: query.search, mode: "insensitive" } },
            ],
          },
        },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.outboundMessage.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: { id: true, fullName: true, phone: true, email: true },
          },
        },
      }),
      this.prisma.outboundMessage.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async userTimeline(userId: string) {
    const [notifications, messages] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.prisma.outboundMessage.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);
    return { notifications, messages };
  }

  async processDueBilling(): Promise<void> {
    const due = await this.prisma.outboundMessage.findMany({
      where: {
        billingStatus: NotificationBillingStatus.PENDING,
        billingDueAt: { lte: new Date() },
        status: OutboundMessageStatus.SENT,
      },
      orderBy: { billingDueAt: "asc" },
      take: 100,
    });
    for (const message of due) {
      try {
        if (message.price <= 0) {
          await this.prisma.outboundMessage.update({
            where: { id: message.id },
            data: {
              billingStatus: NotificationBillingStatus.CHARGED,
              chargedAt: new Date(),
            },
          });
          continue;
        }
        const entry = await this.wallet.applyEntry(
          message.userId,
          -Math.abs(message.price),
          {
            type: WalletTransactionType.USAGE_CHARGE,
            reference: `NTF-${message.id}`,
            description:
              message.channel === NotificationChannel.SMS
                ? "هزینه ارسال پیامک اطلاع‌رسانی"
                : "هزینه ارسال ایمیل اطلاع‌رسانی",
            gateway: "WALLET",
            allowInactive: true,
            allowNegative: true,
            metadata: {
              outboundMessageId: message.id,
              invoiceNumber: message.invoiceNumber,
              channel: message.channel,
            },
          },
        );
        await this.prisma.outboundMessage.update({
          where: { id: message.id },
          data: {
            billingStatus: NotificationBillingStatus.CHARGED,
            chargedAt: new Date(),
            walletTransactionId: entry.id,
          },
        });
      } catch (error) {
        this.logger.error(
          `Notification billing failed (${message.id}): ${String(error)}`,
        );
        await this.prisma.outboundMessage.update({
          where: { id: message.id },
          data: { billingStatus: NotificationBillingStatus.FAILED },
        });
      }
    }
  }

  private async requireEvent(id: string) {
    const event = await this.prisma.notificationEvent.findUnique({
      where: { id },
    });
    if (!event) {
      throw new NotFoundException("رویداد یافت نشد");
    }
    return event;
  }

  private generateInvoiceNumber(): string {
    return `NTF-${Date.now().toString(36).toUpperCase()}${Math.random()
      .toString(36)
      .slice(2, 7)
      .toUpperCase()}`;
  }
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
