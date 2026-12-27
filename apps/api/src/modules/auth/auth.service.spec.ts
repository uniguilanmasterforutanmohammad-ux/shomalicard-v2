/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class HttpException extends Error {
    constructor(
      message: string,
      public readonly status?: number,
    ) {
      super(message);
    }
  }
  class BadRequestException extends HttpException {}
  class UnauthorizedException extends HttpException {}
  class NotFoundException extends HttpException {}
  class ServiceUnavailableException extends HttpException {}
  return {
    BadRequestException,
    HttpException,
    HttpStatus: { TOO_MANY_REQUESTS: 429 },
    Injectable: () => () => undefined,
    Logger: class Logger {
      log() {}
      warn() {}
    },
    NotFoundException,
    ServiceUnavailableException,
    UnauthorizedException,
  };
});

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigService {},
}));

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

jest.mock("../../common/auth/session.store", () => ({
  SessionStore: class SessionStore {},
}));

jest.mock("../../common/redis/redis.service", () => ({
  RedisService: class RedisService {},
}));

jest.mock("./otp-delivery.service", () => ({
  OtpDeliveryService: class OtpDeliveryService {},
}));

import type { ConfigService } from "@nestjs/config";
import type { JwtService } from "@nestjs/jwt";
import type { SessionStore } from "../../common/auth/session.store";
import type { PrismaService } from "../../common/prisma/prisma.service";
import type { RedisService } from "../../common/redis/redis.service";
import { AuthService } from "./auth.service";
import type { OtpDeliveryService } from "./otp-delivery.service";

function createService() {
  const prisma = {
    user: { findFirst: jest.fn(), create: jest.fn() },
  };
  const redis = {
    incr: jest.fn().mockResolvedValue(1),
    expire: jest.fn().mockResolvedValue(1),
    set: jest.fn().mockResolvedValue("OK"),
    get: jest.fn(),
    del: jest.fn().mockResolvedValue(1),
    delete: jest.fn().mockResolvedValue(1),
    ttl: jest.fn().mockResolvedValue(120),
  };
  const otpDelivery = {
    emailConfigured: true,
    sendEmailOtp: jest.fn().mockResolvedValue(undefined),
  };
  const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
  const sessions = {
    listSessions: jest.fn().mockResolvedValue([]),
    revokeSession: jest.fn().mockResolvedValue(true),
    revokeAll: jest.fn().mockResolvedValue(undefined),
    saveRefresh: jest.fn().mockResolvedValue(undefined),
    getRefresh: jest.fn(),
    removeRefresh: jest.fn().mockResolvedValue(undefined),
    isBlocked: jest.fn().mockResolvedValue(false),
    hasSession: jest.fn().mockResolvedValue(true),
  };
  const config = { get: () => undefined } as unknown as ConfigService;
  const service = new AuthService(
    prisma as unknown as PrismaService,
    {} as JwtService,
    redis as unknown as RedisService,
    sessions as unknown as SessionStore,
    otpDelivery as unknown as OtpDeliveryService,
    auditLog as never,
    config,
  );
  return { service, prisma, redis, otpDelivery, auditLog, sessions };
}

describe("AuthService email login", () => {
  it("rejects first-time email registration for users", async () => {
    const { service, prisma, otpDelivery } = createService();
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.requestEmailOtp({ email: "new@example.com", role: "USER" }, "1.1.1.1"),
    ).rejects.toThrow(
      "ورود با ایمیل فقط برای کاربرانی ممکن است که ایمیل خود را در پروفایل ثبت کرده‌اند",
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(otpDelivery.sendEmailOtp).not.toHaveBeenCalled();
  });

  it("rejects unknown admin emails with the admin message", async () => {
    const { service, prisma } = createService();
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.requestEmailOtp({ email: "admin@example.com", role: "ADMIN" }, "1.1.1.1"),
    ).rejects.toThrow("ورود ادمین با این ایمیل مجاز نیست");
  });

  it("sends an OTP when the email is already registered in a profile", async () => {
    const { service, prisma, otpDelivery } = createService();
    prisma.user.findFirst.mockResolvedValue({ id: "user-1" });

    const result = await service.requestEmailOtp(
      { email: "known@example.com", role: "USER" },
      "1.1.1.1",
    );

    expect(result.sent).toBe(true);
    expect(otpDelivery.sendEmailOtp).toHaveBeenCalledWith(
      "known@example.com",
      expect.any(String),
    );
  });
});

describe("AuthService sessions", () => {
  it("marks the current session when listing sessions", async () => {
    const { service, sessions } = createService();
    sessions.listSessions.mockResolvedValue([
      {
        sid: "sid-1",
        createdAt: "2026-01-01T00:00:00.000Z",
        lastUsedAt: "2026-01-01T00:00:00.000Z",
        ip: "1.1.1.1",
        userAgent: "UA-1",
      },
      {
        sid: "sid-2",
        createdAt: "2026-01-02T00:00:00.000Z",
        lastUsedAt: "2026-01-02T00:00:00.000Z",
        ip: "2.2.2.2",
        userAgent: "UA-2",
      },
    ]);

    const result = await service.listSessions("user-1", "sid-2");

    expect(result.find((item) => item.sid === "sid-2")?.isCurrent).toBe(true);
    expect(result.find((item) => item.sid === "sid-1")?.isCurrent).toBe(false);
  });

  it("revokes a single session and records an audit entry", async () => {
    const { service, sessions, auditLog } = createService();
    sessions.revokeSession.mockResolvedValue(true);

    await service.revokeSession("user-1", "sid-1");

    expect(sessions.revokeSession).toHaveBeenCalledWith("user-1", "sid-1");
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.session.revoke" }),
    );
  });

  it("revokes every session for the user", async () => {
    const { service, sessions, auditLog } = createService();

    await service.revokeAllSessions("user-1");

    expect(sessions.revokeAll).toHaveBeenCalledWith("user-1");
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.session.revoke_all" }),
    );
  });
});
