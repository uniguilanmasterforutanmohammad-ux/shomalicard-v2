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
      error() {}
    },
    NotFoundException,
    ServiceUnavailableException,
    UnauthorizedException,
  };
});

jest.mock("@simplewebauthn/server", () => ({
  generateRegistrationOptions: jest.fn(),
  verifyRegistrationResponse: jest.fn(),
  generateAuthenticationOptions: jest.fn(),
  verifyAuthenticationResponse: jest.fn(),
}));

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigService {},
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

jest.mock("../../common/redis/redis.service", () => ({
  RedisService: class RedisService {},
}));

jest.mock("../../common/sms/sms.service", () => ({
  SmsService: class SmsService {},
}));

jest.mock("../../common/mail/mail.service", () => ({
  MailService: class MailService {},
}));

jest.mock("../audit-log/audit-log.service", () => ({
  AuditLogService: class AuditLogService {},
}));

jest.mock("./otp-delivery.service", () => ({
  OtpDeliveryService: class OtpDeliveryService {},
}));

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type { ConfigService } from "@nestjs/config";
import { Prisma } from "../../generated/prisma/client";
import { PasskeyService } from "./passkey.service";
import type { OtpDeliveryService } from "./otp-delivery.service";

const mockedGenerateRegistrationOptions =
  generateRegistrationOptions as jest.Mock;
const mockedVerifyRegistrationResponse =
  verifyRegistrationResponse as jest.Mock;
const mockedGenerateAuthenticationOptions =
  generateAuthenticationOptions as jest.Mock;
const mockedVerifyAuthenticationResponse =
  verifyAuthenticationResponse as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

function createService(
  overrides: {
    otpDevMode?: boolean;
    smsMode?: "otp" | "webotp";
    otpWith?: string;
  } = {},
) {
  const prisma = {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    passkeyCredential: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    notification: {
      create: jest.fn().mockResolvedValue({}),
    },
  };
  const redis = {
    incr: jest.fn().mockResolvedValue(1),
    expire: jest.fn().mockResolvedValue(1),
    set: jest.fn().mockResolvedValue("OK"),
    get: jest.fn(),
    getDel: jest.fn(),
    delete: jest.fn().mockResolvedValue(1),
    eval: jest.fn(),
  };
  const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
  const sms = {
    isEnabled: true,
    isSharedEnabled: false,
    send: jest.fn().mockResolvedValue({ ok: true }),
    sendShared: jest.fn().mockResolvedValue({ ok: true }),
  };
  const mail = {
    isEnabled: false,
    sendMessage: jest.fn().mockResolvedValue(undefined),
  };
  const otpDelivery = {
    smsConfigured: true,
    sendSmsOtp: jest.fn().mockResolvedValue("54321"),
  };
  const configValues: Record<string, unknown> = {
    "passkey.rpId": "shomalicard.ir",
    "passkey.rpName": "شمالی‌کارت",
    "passkey.origins": ["https://shomalicard.ir"],
    "passkey.webOtpDomain": "shomalicard.ir",
    "passkey.smsMode": overrides.smsMode ?? "webotp",
    "passkey.otpWith": overrides.otpWith ?? "",
    "passkey.smsBodyId": "",
    "passkey.deleteSmsBodyId": "",
    "passkey.challengeTtlSeconds": 300,
    "passkey.codeTtlSeconds": 120,
    "passkey.grantTtlSeconds": 300,
    "passkey.handoffTtlSeconds": 180,
    "passkey.rateLimit.requestLimit": 5,
    "passkey.rateLimit.verifyLimit": 10,
    "passkey.rateLimit.loginLimit": 20,
    "passkey.rateLimit.handoffLimit": 30,
    "passkey.rateLimit.handoffPollLimit": 600,
    "passkey.rateLimit.windowSeconds": 600,
    "auth.otpPepper": "pepper",
    otpDevMode: overrides.otpDevMode ?? false,
  };
  const config = {
    get: jest.fn((key: string) => configValues[key]),
  };
  const service = new PasskeyService(
    prisma as never,
    redis as never,
    auditLog as never,
    sms as never,
    mail as never,
    otpDelivery as unknown as OtpDeliveryService,
    config as unknown as ConfigService,
  );
  return { service, prisma, redis, auditLog, sms, mail, otpDelivery, config };
}

describe("PasskeyService prompt state", () => {
  it("offers the prompt only when the account has no passkey and has not dismissed it", async () => {
    const { service, prisma } = createService();
    prisma.user.findFirst.mockResolvedValue({
      phone: "09120000000",
      status: "ACTIVE",
      passkeyPromptSeenAt: null,
      passkeyPromptDismissedAt: null,
      passkeys: [],
      phones: [],
    });

    await expect(service.shouldPrompt("user-1")).resolves.toBe(true);

    prisma.user.findFirst.mockResolvedValue({
      phone: "09120000000",
      status: "ACTIVE",
      passkeyPromptSeenAt: null,
      passkeyPromptDismissedAt: null,
      passkeys: [{ id: "pk-1" }],
      phones: [],
    });
    await expect(service.shouldPrompt("user-1")).resolves.toBe(false);

    prisma.user.findFirst.mockResolvedValue({
      phone: "09120000000",
      status: "ACTIVE",
      passkeyPromptSeenAt: new Date(),
      passkeyPromptDismissedAt: new Date(),
      passkeys: [],
      phones: [],
    });
    await expect(service.shouldPrompt("user-1")).resolves.toBe(false);
  });

  it("persists dismissal and records an audit entry", async () => {
    const { service, prisma, auditLog } = createService();

    await service.dismissPrompt("user-1");

    expect(prisma.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1", deletedAt: null },
        data: expect.objectContaining({
          passkeyPromptDismissedAt: expect.any(Date),
        }),
      }),
    );
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.passkey.prompt.dismiss" }),
    );
  });
});

describe("PasskeyService registration", () => {
  it("sends a purpose-specific SMS with a WebOTP domain line and binds it to the session", async () => {
    const { service, prisma, redis, sms } = createService();
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      email: null,
      status: "ACTIVE",
      phones: [],
    });

    const result = await service.requestRegistrationCode(
      "user-1",
      "sid-1",
      "1.1.1.1",
    );

    expect(result.sent).toBe(true);
    expect(result.attemptId).toBeTruthy();
    expect(sms.send).toHaveBeenCalledTimes(1);
    const [phone, text] = sms.send.mock.calls[0];
    expect(phone).toBe("09120000000");
    expect(text).toContain("کد افزودن کلید عبور به حساب شما:");
    expect(text).toContain("@shomalicard.ir #");
    expect(text).toContain("اگر درخواست نداده‌اید، کد را وارد یا برای کسی ارسال نکنید.");

    const storedKey = redis.set.mock.calls[0][0] as string;
    expect(storedKey).toBe(
      `passkey:code:register:user-1:sid-1:${result.attemptId}`,
    );
    expect(redis.set.mock.calls[0][2]).toBe(120);
  });

  it("uses the ready-made OTP endpoint in otp mode and reports the mode", async () => {
    const { service, prisma, redis, sms, otpDelivery } = createService({
      smsMode: "otp",
    });
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      email: null,
      status: "ACTIVE",
      phones: [],
    });

    const result = await service.requestRegistrationCode(
      "user-1",
      "sid-1",
      "1.1.1.1",
    );

    expect(result.sent).toBe(true);
    expect(result.mode).toBe("otp");
    expect(otpDelivery.sendSmsOtp).toHaveBeenCalledWith(
      "09120000000",
      undefined,
    );
    expect(sms.send).not.toHaveBeenCalled();
    expect(sms.sendShared).not.toHaveBeenCalled();
    expect(redis.set.mock.calls[0][0]).toBe(
      `passkey:code:register:user-1:sid-1:${result.attemptId}`,
    );
  });

  it("passes the dedicated PASSKEY_OTP_WITH record id to the OTP endpoint", async () => {
    const { service, prisma, otpDelivery } = createService({
      smsMode: "otp",
      otpWith: "123456",
    });
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      email: null,
      status: "ACTIVE",
      phones: [],
    });

    await service.requestRegistrationCode("user-1", "sid-1", "1.1.1.1");

    expect(otpDelivery.sendSmsOtp).toHaveBeenCalledWith("09120000000", "123456");
  });

  it("verifies the provider-generated OTP code against the stored hash", async () => {
    const { service, prisma, redis } = createService({ smsMode: "otp" });
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      email: null,
      status: "ACTIVE",
      phones: [],
    });

    const request = await service.requestRegistrationCode(
      "user-1",
      "sid-1",
      "1.1.1.1",
    );
    const stored = JSON.parse(redis.set.mock.calls[0][1] as string) as {
      hash: string;
    };
    expect(stored.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.hash).not.toContain("54321");

    redis.eval.mockResolvedValue(
      JSON.stringify({ hash: stored.hash, attempts: 0 }),
    );
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      status: "ACTIVE",
      passkeyUserHandle: Buffer.from("stable-handle").toString("base64url"),
      passkeys: [],
    });
    mockedGenerateRegistrationOptions.mockResolvedValue({
      challenge: "challenge-1",
    });

    await service.createRegistrationOptions(
      "user-1",
      "sid-1",
      request.attemptId,
      "54321",
      "1.1.1.1",
    );

    expect(redis.eval.mock.calls[0][2][0]).toBe(stored.hash);
  });

  it("reports the configured SMS mode through getSmsMode", () => {
    expect(createService({ smsMode: "otp" }).service.getSmsMode()).toBe("otp");
    expect(createService({ smsMode: "webotp" }).service.getSmsMode()).toBe(
      "webotp",
    );
  });

  it("returns a dev code without SMS when SMS is disabled in development", async () => {
    const { service, prisma, sms } = createService({ otpDevMode: true });
    sms.isEnabled = false;
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      email: null,
      status: "ACTIVE",
      phones: [],
    });

    const result = await service.requestRegistrationCode(
      "user-1",
      "sid-1",
      "1.1.1.1",
    );

    expect(result.devCode).toMatch(/^\d{5}$/);
    expect(sms.send).not.toHaveBeenCalled();
  });

  it("rejects a code that belongs to another session", async () => {
    const { service, redis } = createService();
    redis.eval.mockResolvedValue(null);

    await expect(
      service.createRegistrationOptions(
        "user-1",
        "sid-other",
        "attempt-1",
        "12345",
        "1.1.1.1",
      ),
    ).rejects.toThrow("کد تأیید نادرست یا منقضی شده است");
    expect(redis.eval.mock.calls[0][1]).toEqual([
      "passkey:code:register:user-1:sid-other:attempt-1",
    ]);
  });

  it("generates required resident-key options, excludes existing credentials, and stores grant + challenge", async () => {
    const { service, prisma, redis } = createService();
    const stableHandle = Buffer.from("stable-handle").toString("base64url");
    redis.eval.mockResolvedValue(
      JSON.stringify({ hash: "x", attempts: 0 }),
    );
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      status: "ACTIVE",
      passkeyUserHandle: stableHandle,
      passkeys: [
        { credentialId: "cred-1", transports: ["internal"] },
      ],
    });
    mockedGenerateRegistrationOptions.mockResolvedValue({
      challenge: "challenge-1",
      rp: { id: "shomalicard.ir", name: "شمالی‌کارت" },
      user: { id: stableHandle, name: "user-1", displayName: "کاربر تست" },
      pubKeyCredParams: [],
    });

    const result = await service.createRegistrationOptions(
      "user-1",
      "sid-1",
      "attempt-1",
      "12345",
      "1.1.1.1",
    );

    expect(result.options.challenge).toBe("challenge-1");
    expect(result.grantId).toBeTruthy();
    expect(mockedGenerateRegistrationOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        rpID: "shomalicard.ir",
        attestationType: "none",
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
        excludeCredentials: [
          { id: "cred-1", transports: ["internal"] },
        ],
      }),
    );
    const optionsArg = mockedGenerateRegistrationOptions.mock.calls[0][0];
    expect(optionsArg.userID).toBeInstanceOf(Uint8Array);
    expect(Buffer.from(optionsArg.userID).toString("base64url")).toBe(
      stableHandle,
    );
    expect(redis.set).toHaveBeenCalledWith(
      "passkey:grant:reg:user-1:sid-1:attempt-1",
      expect.stringContaining(result.grantId),
      300,
    );
    expect(redis.set).toHaveBeenCalledWith(
      "passkey:challenge:register:user-1:sid-1:attempt-1",
      expect.stringContaining("challenge-1"),
      300,
    );
  });

  it("rejects a reused or expired registration challenge", async () => {
    const { service, redis } = createService();
    redis.getDel.mockResolvedValueOnce(null);

    await expect(
      service.verifyRegistration(
        "user-1",
        "sid-1",
        "attempt-1",
        "grant-1",
        { id: "cred-1" },
        "1.1.1.1",
      ),
    ).rejects.toThrow("درخواست ثبت کلید عبور منقضی شده است");
  });

  it("rejects a registration response when the grant does not match", async () => {
    const { service, redis } = createService();
    redis.getDel
      .mockResolvedValueOnce(
        JSON.stringify({ challenge: "challenge-1", grantId: "grant-other" }),
      )
      .mockResolvedValueOnce(JSON.stringify({ grantId: "grant-1" }));

    await expect(
      service.verifyRegistration(
        "user-1",
        "sid-1",
        "attempt-1",
        "grant-1",
        { id: "cred-1" },
        "1.1.1.1",
      ),
    ).rejects.toThrow("درخواست ثبت کلید عبور منقضی شده است");
  });

  it("passes trusted origin/RP ID and requires user verification, then stores the credential", async () => {
    const { service, prisma, redis, auditLog } = createService();
    redis.getDel
      .mockResolvedValueOnce(
        JSON.stringify({ challenge: "challenge-1", grantId: "grant-1" }),
      )
      .mockResolvedValueOnce(JSON.stringify({ grantId: "grant-1" }));
    mockedVerifyRegistrationResponse.mockResolvedValue({
      verified: true,
      registrationInfo: {
        credential: {
          id: "cred-1",
          publicKey: Uint8Array.from([1, 2, 3]),
          counter: 0,
          transports: ["internal"],
        },
        credentialDeviceType: "singleDevice",
        credentialBackedUp: false,
      },
    });
    prisma.passkeyCredential.create.mockResolvedValue({
      id: "pk-1",
      name: "کلید عبور این دستگاه",
      deviceType: "singleDevice",
      backedUp: false,
      transports: ["internal"],
      createdAt: new Date(),
      lastUsedAt: null,
    });
    prisma.user.findFirst.mockResolvedValue({
      phone: "09120000000",
      email: null,
    });

    const result = await service.verifyRegistration(
      "user-1",
      "sid-1",
      "attempt-1",
      "grant-1",
      { id: "cred-1" },
      "1.1.1.1",
    );

    expect(result.passkey.id).toBe("pk-1");
    expect(mockedVerifyRegistrationResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        expectedChallenge: "challenge-1",
        expectedOrigin: ["https://shomalicard.ir"],
        expectedRPID: "shomalicard.ir",
        requireUserVerification: true,
      }),
    );
    expect(prisma.passkeyCredential.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-1",
          credentialId: "cred-1",
          publicKey: Buffer.from([1, 2, 3]).toString("base64url"),
          counter: 0n,
          transports: ["internal"],
        }),
      }),
    );
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.passkey.register" }),
    );
  });

  it("rejects an unverified registration response (missing user verification / wrong origin)", async () => {
    const { service, redis } = createService();
    redis.getDel
      .mockResolvedValueOnce(
        JSON.stringify({ challenge: "challenge-1", grantId: "grant-1" }),
      )
      .mockResolvedValueOnce(JSON.stringify({ grantId: "grant-1" }));
    mockedVerifyRegistrationResponse.mockResolvedValue({ verified: false });

    await expect(
      service.verifyRegistration(
        "user-1",
        "sid-1",
        "attempt-1",
        "grant-1",
        { id: "cred-1" },
        "1.1.1.1",
      ),
    ).rejects.toThrow("ثبت کلید عبور ناموفق بود");
  });

  it("rejects a duplicate credential", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel
      .mockResolvedValueOnce(
        JSON.stringify({ challenge: "challenge-1", grantId: "grant-1" }),
      )
      .mockResolvedValueOnce(JSON.stringify({ grantId: "grant-1" }));
    mockedVerifyRegistrationResponse.mockResolvedValue({
      verified: true,
      registrationInfo: {
        credential: {
          id: "cred-1",
          publicKey: Uint8Array.from([1, 2, 3]),
          counter: 0,
          transports: [],
        },
        credentialDeviceType: "singleDevice",
        credentialBackedUp: false,
      },
    });
    const duplicate = Object.create(
      Prisma.PrismaClientKnownRequestError.prototype,
    ) as Prisma.PrismaClientKnownRequestError;
    duplicate.code = "P2002";
    prisma.passkeyCredential.create.mockRejectedValue(duplicate);

    await expect(
      service.verifyRegistration(
        "user-1",
        "sid-1",
        "attempt-1",
        "grant-1",
        { id: "cred-1" },
        "1.1.1.1",
      ),
    ).rejects.toThrow("ثبت کلید عبور ناموفق بود");
  });
});

describe("PasskeyService login", () => {
  const loginResponse = {
    id: "cred-1",
    rawId: "cred-1",
    type: "public-key",
    response: {
      clientDataJSON: "x",
      authenticatorData: "y",
      signature: "z",
      userHandle: "stable-handle",
    },
    clientExtensionResults: {},
  };

  it("uses discoverable credentials with required user verification", async () => {
    const { service, redis } = createService();
    mockedGenerateAuthenticationOptions.mockResolvedValue({
      challenge: "login-challenge",
      rpId: "shomalicard.ir",
      allowCredentials: [],
      userVerification: "required",
    });

    const result = await service.createLoginOptions("1.1.1.1");

    expect(mockedGenerateAuthenticationOptions).toHaveBeenCalledWith({
      rpID: "shomalicard.ir",
      allowCredentials: [],
      userVerification: "required",
    });
    expect(result.bindingId).toBeTruthy();
    expect(redis.set).toHaveBeenCalledWith(
      `passkey:challenge:login:${result.bindingId}`,
      expect.stringContaining("login-challenge"),
      300,
    );
  });

  it("accepts a zero counter and updates it from the library output", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({ challenge: "login-challenge" }),
    );
    prisma.passkeyCredential.findUnique.mockResolvedValue({
      id: "pk-1",
      userId: "user-1",
      credentialId: "cred-1",
      publicKey: Buffer.from([1, 2, 3]).toString("base64url"),
      counter: 0n,
      transports: ["internal"],
      user: {
        id: "user-1",
        status: "ACTIVE",
        deletedAt: null,
        passkeyUserHandle: "stable-handle",
      },
    });
    mockedVerifyAuthenticationResponse.mockResolvedValue({
      verified: true,
      authenticationInfo: {
        newCounter: 0,
        credentialDeviceType: "singleDevice",
        credentialBackedUp: false,
      },
    });

    const result = await service.verifyLogin(
      loginResponse,
      "binding-1",
      "1.1.1.1",
    );

    expect(result).toEqual({ userId: "user-1" });
    expect(mockedVerifyAuthenticationResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        expectedChallenge: "login-challenge",
        expectedOrigin: ["https://shomalicard.ir"],
        expectedRPID: "shomalicard.ir",
        requireUserVerification: true,
        credential: expect.objectContaining({ counter: 0 }),
      }),
    );
    expect(prisma.passkeyCredential.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pk-1" },
        data: expect.objectContaining({ counter: 0n }),
      }),
    );
  });

  it("rejects a deleted credential with a generic error", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({ challenge: "login-challenge" }),
    );
    prisma.passkeyCredential.findUnique.mockResolvedValue(null);

    await expect(
      service.verifyLogin(loginResponse, "binding-1", "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
  });

  it("rejects a userHandle that does not match the credential owner", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({ challenge: "login-challenge" }),
    );
    prisma.passkeyCredential.findUnique.mockResolvedValue({
      id: "pk-1",
      userId: "user-1",
      credentialId: "cred-1",
      publicKey: "AQID",
      counter: 0n,
      transports: [],
      user: {
        id: "user-1",
        status: "ACTIVE",
        deletedAt: null,
        passkeyUserHandle: "other-handle",
      },
    });

    await expect(
      service.verifyLogin(loginResponse, "binding-1", "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
    expect(mockedVerifyAuthenticationResponse).not.toHaveBeenCalled();
  });

  it("rejects a reused login challenge or missing browser binding", async () => {
    const { service, redis } = createService();
    redis.getDel.mockResolvedValue(null);

    await expect(
      service.verifyLogin(loginResponse, "binding-1", "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");

    await expect(
      service.verifyLogin(loginResponse, undefined, "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
  });

  it("rejects an unverified assertion (missing user verification / wrong origin)", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({ challenge: "login-challenge" }),
    );
    prisma.passkeyCredential.findUnique.mockResolvedValue({
      id: "pk-1",
      userId: "user-1",
      credentialId: "cred-1",
      publicKey: "AQID",
      counter: 0n,
      transports: [],
      user: {
        id: "user-1",
        status: "ACTIVE",
        deletedAt: null,
        passkeyUserHandle: "stable-handle",
      },
    });
    mockedVerifyAuthenticationResponse.mockResolvedValue({ verified: false });

    await expect(
      service.verifyLogin(loginResponse, "binding-1", "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
  });
});

describe("PasskeyService deletion", () => {
  it("requires a fresh SMS code bound to the passkey and then deletes it", async () => {
    const { service, prisma, redis, sms, auditLog } = createService();
    prisma.passkeyCredential.findFirst.mockResolvedValue({ id: "pk-1" });
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      fullName: "کاربر تست",
      phone: "09120000000",
      email: null,
      status: "ACTIVE",
      phones: [],
    });

    const request = await service.requestDeleteCode(
      "user-1",
      "sid-1",
      "pk-1",
      "1.1.1.1",
    );
    expect(sms.send.mock.calls[0][1]).toContain("کد حذف کلید عبور از حساب شما:");

    redis.eval.mockResolvedValue(
      JSON.stringify({
        hash: "x",
        attempts: 0,
        targetId: "pk-1",
      }),
    );

    await expect(
      service.deletePasskey(
        "user-1",
        "sid-1",
        "pk-1",
        request.attemptId,
        "12345",
        "1.1.1.1",
      ),
    ).resolves.toEqual({ success: true });
    expect(prisma.passkeyCredential.deleteMany).toHaveBeenCalledWith({
      where: { id: "pk-1", userId: "user-1" },
    });
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.passkey.delete" }),
    );
  });

  it("rejects a code issued for a different passkey", async () => {
    const { service, redis } = createService();
    redis.eval.mockResolvedValue(
      JSON.stringify({
        hash: "x",
        attempts: 0,
        targetId: "pk-other",
      }),
    );

    await expect(
      service.deletePasskey(
        "user-1",
        "sid-1",
        "pk-1",
        "attempt-1",
        "12345",
        "1.1.1.1",
      ),
    ).rejects.toThrow("درخواست حذف کلید عبور نامعتبر است");
  });
});

describe("PasskeyService QR handoff", () => {
  const handoffId = "handoffId1234567890";
  const handoffResponse = {
    id: "cred-1",
    rawId: "cred-1",
    type: "public-key",
    response: {
      clientDataJSON: "x",
      authenticatorData: "y",
      signature: "z",
      userHandle: "stable-handle",
    },
    clientExtensionResults: {},
  };

  function mockValidCredential(prisma: ReturnType<typeof createService>["prisma"]) {
    prisma.passkeyCredential.findUnique.mockResolvedValue({
      id: "pk-1",
      userId: "user-1",
      credentialId: "cred-1",
      publicKey: Buffer.from([1, 2, 3]).toString("base64url"),
      counter: 0n,
      transports: ["internal"],
      user: {
        id: "user-1",
        status: "ACTIVE",
        deletedAt: null,
        passkeyUserHandle: "stable-handle",
      },
    });
  }

  it("starts a handoff with a public id, a hashed secret, and a short TTL", async () => {
    const { service, redis } = createService();

    const result = await service.startHandoff("1.1.1.1");

    expect(result.handoffId).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(result.secret).toBeTruthy();
    expect(result.expiresIn).toBe(180);
    expect(redis.set).toHaveBeenCalledWith(
      `passkey:handoff:${result.handoffId}`,
      expect.stringContaining('"status":"pending"'),
      180,
    );
    const stored = JSON.parse(redis.set.mock.calls[0][1] as string);
    expect(stored.secretHash).not.toBe(result.secret);
    expect(stored.secretHash).toHaveLength(64);
  });

  it("issues phone authentication options bound to the handoff challenge", async () => {
    const { service, redis } = createService();
    redis.get.mockResolvedValue(
      JSON.stringify({ secretHash: "x", status: "pending", createdAt: 1 }),
    );
    mockedGenerateAuthenticationOptions.mockResolvedValue({
      challenge: "handoff-challenge",
      rpId: "shomalicard.ir",
      allowCredentials: [],
      userVerification: "required",
    });

    const result = await service.createHandoffAuthOptions(handoffId, "1.1.1.1");

    expect(result.bindingId).toBeTruthy();
    expect(redis.set).toHaveBeenCalledWith(
      `passkey:challenge:login:${result.bindingId}`,
      expect.stringContaining('"handoffId":"handoffId1234567890"'),
      300,
    );
  });

  it("rejects phone options for an expired or unknown handoff", async () => {
    const { service, redis } = createService();
    redis.get.mockResolvedValue(null);

    await expect(
      service.createHandoffAuthOptions(handoffId, "1.1.1.1"),
    ).rejects.toThrow("درخواست ورود با QR منقضی شده است");
  });

  it("rejects an invalid handoff id before touching the database", async () => {
    const { service, prisma } = createService();

    await expect(
      service.createHandoffAuthOptions("bad id!", "1.1.1.1"),
    ).rejects.toThrow("درخواست ورود با QR نامعتبر است");
    expect(prisma.passkeyCredential.findUnique).not.toHaveBeenCalled();
  });

  it("approves the handoff only after a verified assertion bound to that handoff", async () => {
    const { service, prisma, redis, auditLog } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({ challenge: "handoff-challenge", handoffId }),
    );
    mockValidCredential(prisma);
    mockedVerifyAuthenticationResponse.mockResolvedValue({
      verified: true,
      authenticationInfo: {
        newCounter: 0,
        credentialDeviceType: "multiDevice",
        credentialBackedUp: true,
      },
    });
    redis.eval.mockResolvedValue(1);

    const result = await service.verifyHandoffAuth(
      handoffId,
      handoffResponse,
      "binding-1",
      "1.1.1.1",
    );

    expect(result).toEqual({ ok: true });
    expect(redis.eval).toHaveBeenCalledWith(
      expect.stringContaining("record.status = 'approved'"),
      [`passkey:handoff:${handoffId}`],
      ["user-1", "180"],
    );
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.passkey.handoff.approve" }),
    );
  });

  it("rejects a challenge that belongs to another handoff", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({
        challenge: "handoff-challenge",
        handoffId: "otherHandoff12345678",
      }),
    );
    mockValidCredential(prisma);

    await expect(
      service.verifyHandoffAuth(
        handoffId,
        handoffResponse,
        "binding-1",
        "1.1.1.1",
      ),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
    expect(mockedVerifyAuthenticationResponse).not.toHaveBeenCalled();
  });

  it("rejects a normal login that tries to reuse a handoff challenge", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({ challenge: "handoff-challenge", handoffId }),
    );
    mockValidCredential(prisma);

    await expect(
      service.verifyLogin(handoffResponse, "binding-1", "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
    expect(mockedVerifyAuthenticationResponse).not.toHaveBeenCalled();
  });

  it("rejects approval when the handoff already expired or was consumed", async () => {
    const { service, prisma, redis } = createService();
    redis.getDel.mockResolvedValue(
      JSON.stringify({ challenge: "handoff-challenge", handoffId }),
    );
    mockValidCredential(prisma);
    mockedVerifyAuthenticationResponse.mockResolvedValue({
      verified: true,
      authenticationInfo: {
        newCounter: 0,
        credentialDeviceType: "multiDevice",
        credentialBackedUp: true,
      },
    });
    redis.eval.mockResolvedValue(0);

    await expect(
      service.verifyHandoffAuth(
        handoffId,
        handoffResponse,
        "binding-1",
        "1.1.1.1",
      ),
    ).rejects.toThrow("درخواست ورود با QR منقضی شده است");
  });

  it("reports pending while the phone has not approved yet", async () => {
    const { service, redis } = createService();
    redis.eval.mockResolvedValue("pending");

    await expect(
      service.pollHandoff(handoffId, "secret-1", "1.1.1.1"),
    ).resolves.toEqual({ status: "pending" });
  });

  it("returns the approved user id exactly once on claim", async () => {
    const { service, redis } = createService();
    redis.eval.mockResolvedValue("approved:user-1");

    await expect(
      service.pollHandoff(handoffId, "secret-1", "1.1.1.1"),
    ).resolves.toEqual({ status: "approved", userId: "user-1" });
  });

  it("reports expired for a missing handoff", async () => {
    const { service, redis } = createService();
    redis.eval.mockResolvedValue("expired");

    await expect(
      service.pollHandoff(handoffId, "secret-1", "1.1.1.1"),
    ).resolves.toEqual({ status: "expired" });
  });

  it("rejects polling with the wrong laptop secret", async () => {
    const { service, redis } = createService();
    redis.eval.mockResolvedValue("forbidden");

    await expect(
      service.pollHandoff(handoffId, "wrong-secret", "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
  });

  it("rejects polling without the laptop cookie", async () => {
    const { service } = createService();

    await expect(
      service.pollHandoff(handoffId, undefined, "1.1.1.1"),
    ).rejects.toThrow("ورود با کلید عبور ناموفق بود");
  });
});
