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
  const config = { get: () => undefined } as unknown as ConfigService;
  const service = new AuthService(
    prisma as unknown as PrismaService,
    {} as JwtService,
    redis as unknown as RedisService,
    {} as SessionStore,
    otpDelivery as unknown as OtpDeliveryService,
    auditLog as never,
    config,
  );
  return { service, prisma, redis, otpDelivery, auditLog };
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
