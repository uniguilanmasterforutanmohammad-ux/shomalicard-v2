import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { AuditLogCategory, Prisma } from "../../generated/prisma/client";
import {
  QueryAuditLogDto,
  UpdateAuditLogSettingsDto,
} from "./dto/audit-log.dto";

const SETTING_ID = "default";
const MAX_SUMMARY = 500;
const MAX_METADATA = 2000;
const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const EXPORT_LIMIT = 50000;
const TEHRAN_OFFSET = "+03:30";

export interface AuditLogEntry {
  category?: AuditLogCategory;
  action: string;
  summary: string;
  actorId?: string | null;
  actorRole?: string | null;
  actorLabel?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  targetLabel?: string | null;
  method?: string | null;
  path?: string | null;
  statusCode?: number | null;
  durationMs?: number | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: unknown;
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function compactMetadata(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  try {
    const json = JSON.stringify(value);
    if (!json) {
      return undefined;
    }
    if (json.length > MAX_METADATA) {
      return { truncated: true, preview: json.slice(0, MAX_METADATA) };
    }
    return JSON.parse(json) as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

function parseFrom(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00.000${TEHRAN_OFFSET}`)
    : new Date(value);
}

function parseTo(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T23:59:59.999${TEHRAN_OFFSET}`)
    : new Date(value);
}

function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

@Injectable()
export class AuditLogService implements OnModuleInit {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === "test") {
      return;
    }
    void this.cleanupExpired().catch((error: unknown) => {
      this.logger.warn(`Audit log cleanup failed: ${String(error)}`);
    });
    const timer = setInterval(() => {
      void this.cleanupExpired().catch((error: unknown) => {
        this.logger.warn(`Audit log cleanup failed: ${String(error)}`);
      });
    }, CLEANUP_INTERVAL_MS);
    timer.unref?.();
  }

  /**
   * Writes a compact audit entry. Never throws so logging cannot break the
   * caller's request or transaction.
   */
  async record(entry: AuditLogEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          category: entry.category ?? AuditLogCategory.SYSTEM,
          action: truncate(entry.action, 120),
          summary: truncate(entry.summary, MAX_SUMMARY),
          actorId: entry.actorId ?? null,
          actorRole: entry.actorRole ?? null,
          actorLabel: entry.actorLabel
            ? truncate(entry.actorLabel, 200)
            : null,
          targetType: entry.targetType ?? null,
          targetId: entry.targetId ?? null,
          targetLabel: entry.targetLabel
            ? truncate(entry.targetLabel, 200)
            : null,
          method: entry.method ?? null,
          path: entry.path ? truncate(entry.path, 300) : null,
          statusCode: entry.statusCode ?? null,
          durationMs: entry.durationMs ?? null,
          ip: entry.ip ? truncate(entry.ip, 64) : null,
          userAgent: entry.userAgent ? truncate(entry.userAgent, 200) : null,
          metadata: compactMetadata(entry.metadata),
        },
      });
    } catch (error) {
      this.logger.warn(`Audit log write failed: ${String(error)}`);
    }
  }

  async list(query: QueryAuditLogDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 30, 100);
    const where = this.buildWhere(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async exportCsv(query: QueryAuditLogDto): Promise<string> {
    const rows = await this.prisma.auditLog.findMany({
      where: this.buildWhere(query),
      orderBy: { createdAt: "desc" },
      take: EXPORT_LIMIT,
    });
    const header = [
      "زمان (ISO)",
      "دسته",
      "اقدام",
      "خلاصه",
      "کاربر",
      "شناسه کاربر",
      "نقش",
      "هدف",
      "شناسه هدف",
      "متد",
      "مسیر",
      "کد وضعیت",
      "مدت (ms)",
      "IP",
    ];
    const lines = [header.map(csvCell).join(",")];
    for (const row of rows) {
      lines.push(
        [
          row.createdAt.toISOString(),
          row.category,
          row.action,
          row.summary,
          row.actorLabel ?? "",
          row.actorId ?? "",
          row.actorRole ?? "",
          row.targetLabel ?? "",
          row.targetId ?? "",
          row.method ?? "",
          row.path ?? "",
          row.statusCode != null ? String(row.statusCode) : "",
          row.durationMs != null ? String(row.durationMs) : "",
          row.ip ?? "",
        ]
          .map(csvCell)
          .join(","),
      );
    }
    return `\uFEFF${lines.join("\r\n")}`;
  }

  async getSettings() {
    const existing = await this.prisma.auditLogSetting.findUnique({
      where: { id: SETTING_ID },
    });
    if (existing) {
      return existing;
    }
    try {
      return await this.prisma.auditLogSetting.create({
        data: { id: SETTING_ID },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return this.prisma.auditLogSetting.findUniqueOrThrow({
          where: { id: SETTING_ID },
        });
      }
      throw error;
    }
  }

  async updateSettings(dto: UpdateAuditLogSettingsDto, adminId: string) {
    await this.getSettings();
    return this.prisma.auditLogSetting.update({
      where: { id: SETTING_ID },
      data: { retentionMonths: dto.retentionMonths, updatedBy: adminId },
    });
  }

  async cleanupExpired() {
    const settings = await this.getSettings();
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - settings.retentionMonths);
    let removed = 0;
    for (let round = 0; round < 100; round += 1) {
      const batch = await this.prisma.auditLog.findMany({
        where: { createdAt: { lt: cutoff } },
        select: { id: true },
        take: 1000,
      });
      if (batch.length === 0) {
        break;
      }
      const result = await this.prisma.auditLog.deleteMany({
        where: { id: { in: batch.map((row) => row.id) } },
      });
      removed += result.count;
      if (batch.length < 1000) {
        break;
      }
    }
    return {
      removed,
      cutoff,
      retentionMonths: settings.retentionMonths,
    };
  }

  private buildWhere(query: QueryAuditLogDto): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.category) {
      where.category = query.category as AuditLogCategory;
    }
    if (query.action) {
      where.action = { contains: query.action, mode: "insensitive" };
    }
    if (query.actorId) {
      where.actorId = query.actorId;
    }
    const term = query.search?.trim();
    if (term) {
      where.OR = [
        { summary: { contains: term, mode: "insensitive" } },
        { action: { contains: term, mode: "insensitive" } },
        { actorLabel: { contains: term, mode: "insensitive" } },
        { actorId: { contains: term, mode: "insensitive" } },
        { targetLabel: { contains: term, mode: "insensitive" } },
        { targetId: { contains: term, mode: "insensitive" } },
        { path: { contains: term, mode: "insensitive" } },
        { ip: { contains: term, mode: "insensitive" } },
      ];
    }
    const createdAt: Prisma.DateTimeFilter = {};
    if (query.from) {
      createdAt.gte = parseFrom(query.from);
    }
    if (query.to) {
      createdAt.lte = parseTo(query.to);
    }
    if (Object.keys(createdAt).length > 0) {
      where.createdAt = createdAt;
    }
    return where;
  }
}
