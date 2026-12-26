/// <reference types="jest" />

jest.mock("@nestjs/common", () => ({
  Injectable: () => () => undefined,
  Logger: class Logger {
    log() {}
    warn() {}
  },
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

import type { PrismaService } from "../../common/prisma/prisma.service";
import { AuditLogCategory } from "../../generated/prisma/client";
import { AuditLogService } from "./audit-log.service";

function createService() {
  const prisma = {
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: "log-1" }),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    auditLogSetting: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    $transaction: jest.fn((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    ),
  };
  const service = new AuditLogService(prisma as unknown as PrismaService);
  return { service, prisma };
}

describe("AuditLogService", () => {
  it("writes a compact entry and truncates long summaries", async () => {
    const { service, prisma } = createService();
    const longSummary = "x".repeat(900);

    await service.record({
      action: "auth.login",
      summary: longSummary,
      actorId: "user-1",
      metadata: { ok: true },
    });

    const data = prisma.auditLog.create.mock.calls[0][0].data;
    expect(data.summary.length).toBeLessThanOrEqual(500);
    expect(data.action).toBe("auth.login");
    expect(data.actorId).toBe("user-1");
    expect(data.metadata).toEqual({ ok: true });
  });

  it("never throws when the database write fails", async () => {
    const { service, prisma } = createService();
    prisma.auditLog.create.mockRejectedValue(new Error("db down"));

    await expect(
      service.record({ action: "x", summary: "y" }),
    ).resolves.toBeUndefined();
  });

  it("skips disabled categories and disabled actions", async () => {
    const { service, prisma } = createService();
    prisma.auditLogSetting.findUnique.mockResolvedValue({
      retentionMonths: 6,
      disabledCategories: ["WALLET"],
      disabledActions: ["inquiry.identity"],
    });

    await service.record({
      category: AuditLogCategory.WALLET,
      action: "wallet.transfer",
      summary: "x",
    });
    await service.record({
      category: AuditLogCategory.INQUIRY,
      action: "inquiry.identity.success",
      summary: "x",
    });

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it("records disabled entries when forced", async () => {
    const { service, prisma } = createService();
    prisma.auditLogSetting.findUnique.mockResolvedValue({
      retentionMonths: 6,
      disabledCategories: ["ADMIN"],
      disabledActions: [],
    });

    await service.record({
      force: true,
      category: AuditLogCategory.ADMIN,
      action: "admin.audit-log.settings",
      summary: "تنظیمات",
    });

    expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it("exposes the catalog of categories and actions", () => {
    const { service } = createService();
    const catalog = service.getCatalog();
    expect(catalog.categories.length).toBeGreaterThan(0);
    expect(catalog.actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "auth.login", category: "AUTH" }),
      ]),
    );
  });

  it("filters by search, category and date range", async () => {
    const { service, prisma } = createService();

    await service.list({
      search: "محمد",
      category: "AUTH",
      from: "2026-12-01",
      to: "2026-12-31",
      page: 2,
      pageSize: 10,
    });

    const query = prisma.auditLog.findMany.mock.calls[0][0];
    expect(query.where.category).toBe("AUTH");
    expect(query.where.OR.length).toBeGreaterThan(0);
    expect(query.where.createdAt.gte).toEqual(
      new Date("2026-12-01T00:00:00.000+03:30"),
    );
    expect(query.where.createdAt.lte).toEqual(
      new Date("2026-12-31T23:59:59.999+03:30"),
    );
    expect(query.skip).toBe(10);
    expect(query.take).toBe(10);
  });

  it("purges rows older than the retention window", async () => {
    const { service, prisma } = createService();
    prisma.auditLogSetting.findUnique.mockResolvedValue({
      id: "default",
      retentionMonths: 3,
    });
    prisma.auditLog.findMany
      .mockResolvedValueOnce([{ id: "old-1" }, { id: "old-2" }])
      .mockResolvedValueOnce([]);
    prisma.auditLog.deleteMany.mockResolvedValue({ count: 2 });

    const result = await service.cleanupExpired();

    expect(result.removed).toBe(2);
    expect(result.retentionMonths).toBe(3);
    expect(prisma.auditLog.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["old-1", "old-2"] } },
    });
  });

  it("exports CSV with BOM and escaped cells", async () => {
    const { service, prisma } = createService();
    prisma.auditLog.findMany.mockResolvedValue([
      {
        createdAt: new Date("2026-12-26T10:00:00.000Z"),
        category: "AUTH",
        action: "auth.login",
        summary: 'ورود "موفق"',
        actorLabel: "محمد",
        actorId: "user-1",
        actorRole: "USER",
        targetLabel: null,
        targetId: null,
        method: null,
        path: null,
        statusCode: null,
        durationMs: null,
        ip: "1.2.3.4",
      },
    ]);

    const csv = await service.exportCsv({});

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"ورود ""موفق"""');
    expect(csv).toContain('"auth.login"');
  });
});
