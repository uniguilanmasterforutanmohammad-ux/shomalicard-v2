import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { MailService } from "../../common/mail/mail.service";
import { PrismaService } from "../../common/prisma/prisma.service";
import { RedisService } from "../../common/redis/redis.service";
import { SmsService } from "../../common/sms/sms.service";
import { AuditLogCategory, Prisma } from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import { OtpDeliveryService } from "./otp-delivery.service";

const PASSKEY_CODE_MAX_ATTEMPTS = 5;
const MAX_WEBAUTHN_RESPONSE_BYTES = 64 * 1024;
const GENERIC_LOGIN_ERROR = "ورود با کلید عبور ناموفق بود";
const GENERIC_REGISTER_ERROR = "ثبت کلید عبور ناموفق بود";
const EXPIRED_REGISTRATION_ERROR =
  "درخواست ثبت کلید عبور منقضی شده است، دوباره تلاش کنید";
const INVALID_CODE_ERROR = "کد تأیید نادرست یا منقضی شده است";
const HANDOFF_EXPIRED_ERROR =
  "درخواست ورود با QR منقضی شده است، دوباره تلاش کنید";

/**
 * Atomically marks a pending handoff as approved by the phone that completed a
 * passkey assertion. Returns 1 on success, 0 when the handoff is missing,
 * expired, or already approved.
 */
const APPROVE_HANDOFF_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then
  return 0
end
local ok, record = pcall(cjson.decode, raw)
if not ok then
  redis.call('DEL', KEYS[1])
  return 0
end
if record.status ~= 'pending' then
  return 0
end
record.status = 'approved'
record.userId = ARGV[1]
local ttl = tonumber(ARGV[2])
if not ttl or ttl < 1 then ttl = 180 end
redis.call('SET', KEYS[1], cjson.encode(record), 'EX', ttl)
return 1
`;

/**
 * Atomically inspects a handoff for the laptop that started it. Verifies the
 * laptop's secret hash, reports `pending`, or consumes an `approved` record
 * exactly once and returns the owner's user id.
 */
const POLL_HANDOFF_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then
  return 'expired'
end
local ok, record = pcall(cjson.decode, raw)
if not ok then
  redis.call('DEL', KEYS[1])
  return 'expired'
end
if record.secretHash ~= ARGV[1] then
  return 'forbidden'
end
if record.status == 'pending' then
  return 'pending'
end
if record.status == 'approved' then
  redis.call('DEL', KEYS[1])
  return 'approved:' .. tostring(record.userId or '')
end
return 'expired'
`;

const CONSUME_CODE_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
if not raw then
  return false
end
local ok, record = pcall(cjson.decode, raw)
if not ok then
  redis.call('DEL', KEYS[1])
  return false
end
local attempts = tonumber(record.attempts or 0)
local maxAttempts = tonumber(ARGV[2])
if attempts >= maxAttempts then
  redis.call('DEL', KEYS[1])
  return false
end
if record.hash == ARGV[1] then
  redis.call('DEL', KEYS[1])
  return raw
end
record.attempts = attempts + 1
if record.attempts >= maxAttempts then
  redis.call('DEL', KEYS[1])
else
  local ttl = redis.call('TTL', KEYS[1])
  if ttl < 1 then ttl = 1 end
  redis.call('SET', KEYS[1], cjson.encode(record), 'EX', ttl)
end
return false
`;

type PasskeyPurpose = "register" | "delete";
type PasskeySmsAction = "add" | "delete";
export type PasskeySmsMode = "otp" | "webotp";

interface PasskeyCodeRecord {
  hash: string;
  attempts: number;
  targetId?: string;
}

interface PasskeyChallengeRecord {
  challenge: string;
  grantId?: string;
  handoffId?: string;
}

interface PasskeyGrantRecord {
  grantId: string;
}

interface PasskeyHandoffRecord {
  secretHash: string;
  status: "pending" | "approved";
  userId?: string;
  createdAt: number;
}

interface UserWithPhone {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  status: string;
  phones: Array<{ phone: string; isPrimary: boolean }>;
}

export interface PasskeyRegistrationRequestResult {
  sent: boolean;
  expiresIn: number;
  attemptId: string;
  mode: PasskeySmsMode;
  devCode?: string;
}

export interface PasskeyRegistrationOptionsResult {
  options: PublicKeyCredentialCreationOptionsJSON;
  grantId: string;
  attemptId: string;
}

export interface PasskeyLoginOptionsResult {
  options: PublicKeyCredentialRequestOptionsJSON;
  bindingId: string;
  ttlSeconds: number;
}

export interface PasskeyHandoffStartResult {
  handoffId: string;
  secret: string;
  expiresIn: number;
}

export type PasskeyHandoffPollResult =
  | { status: "pending" }
  | { status: "expired" }
  | { status: "approved"; userId: string };

@Injectable()
export class PasskeyService {
  private readonly logger = new Logger(PasskeyService.name);
  private readonly rpId: string;
  private readonly rpName: string;
  private readonly origins: string[];
  private readonly webOtpDomain: string;
  private readonly smsMode: PasskeySmsMode;
  private readonly otpWith: string;
  private readonly smsBodyId: string;
  private readonly deleteSmsBodyId: string;
  private readonly challengeTtlSeconds: number;
  private readonly codeTtlSeconds: number;
  private readonly grantTtlSeconds: number;
  private readonly handoffTtlSeconds: number;
  private readonly requestLimit: number;
  private readonly verifyLimit: number;
  private readonly loginLimit: number;
  private readonly handoffLimit: number;
  private readonly handoffPollLimit: number;
  private readonly rateWindowSeconds: number;
  private readonly otpPepper: string;
  private readonly otpDevMode: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly auditLog: AuditLogService,
    private readonly sms: SmsService,
    private readonly mail: MailService,
    private readonly otpDelivery: OtpDeliveryService,
    config: ConfigService,
  ) {
    this.rpId = config.get<string>("passkey.rpId") ?? "localhost";
    this.rpName = config.get<string>("passkey.rpName") ?? "شمالی‌کارت";
    this.origins = config.get<string[]>("passkey.origins") ?? [
      "http://localhost:3000",
    ];
    this.webOtpDomain =
      config.get<string>("passkey.webOtpDomain") ?? this.rpId;
    this.smsMode = config.get<PasskeySmsMode>("passkey.smsMode") ?? "otp";
    this.otpWith = config.get<string>("passkey.otpWith") ?? "";
    this.smsBodyId = config.get<string>("passkey.smsBodyId") ?? "";
    this.deleteSmsBodyId =
      config.get<string>("passkey.deleteSmsBodyId") ?? this.smsBodyId;
    this.challengeTtlSeconds =
      config.get<number>("passkey.challengeTtlSeconds") ?? 300;
    this.codeTtlSeconds = config.get<number>("passkey.codeTtlSeconds") ?? 120;
    this.grantTtlSeconds = config.get<number>("passkey.grantTtlSeconds") ?? 300;
    this.handoffTtlSeconds =
      config.get<number>("passkey.handoffTtlSeconds") ?? 180;
    this.requestLimit =
      config.get<number>("passkey.rateLimit.requestLimit") ?? 5;
    this.verifyLimit = config.get<number>("passkey.rateLimit.verifyLimit") ?? 10;
    this.loginLimit = config.get<number>("passkey.rateLimit.loginLimit") ?? 20;
    this.handoffLimit =
      config.get<number>("passkey.rateLimit.handoffLimit") ?? 30;
    this.handoffPollLimit =
      config.get<number>("passkey.rateLimit.handoffPollLimit") ?? 600;
    this.rateWindowSeconds =
      config.get<number>("passkey.rateLimit.windowSeconds") ?? 600;
    this.otpPepper = config.get<string>("auth.otpPepper") ?? "change-me";
    this.otpDevMode = config.get<boolean>("otpDevMode") === true;
  }

  async shouldPrompt(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        phone: true,
        status: true,
        passkeyPromptSeenAt: true,
        passkeyPromptDismissedAt: true,
        passkeys: { select: { id: true }, take: 1 },
        phones: { select: { phone: true }, take: 1 },
      },
    });
    if (!user || user.status === "SUSPENDED") {
      return false;
    }
    if (user.passkeys.length > 0) {
      return false;
    }
    if (user.passkeyPromptSeenAt || user.passkeyPromptDismissedAt) {
      return false;
    }
    return Boolean(user.phone || user.phones.length > 0);
  }

  async markPromptSeen(userId: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, passkeyPromptSeenAt: null },
      data: { passkeyPromptSeenAt: new Date() },
    });
  }

  async dismissPrompt(userId: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, deletedAt: null },
      data: {
        passkeyPromptSeenAt: new Date(),
        passkeyPromptDismissedAt: new Date(),
      },
    });
    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.passkey.prompt.dismiss",
      summary: "رد پیشنهاد فعال‌سازی کلید عبور",
      actorId: userId,
    });
  }

  async listPasskeys(userId: string) {
    return this.prisma.passkeyCredential.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        deviceType: true,
        backedUp: true,
        transports: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });
  }

  getSmsMode(): PasskeySmsMode {
    return this.smsMode;
  }

  async requestRegistrationCode(
    userId: string,
    sid: string | undefined,
    ip: string,
  ): Promise<PasskeyRegistrationRequestResult> {
    const sessionId = this.requireSid(sid);
    await this.enforceRequestRateLimit(userId, ip);
    const user = await this.getUserWithPhone(userId);
    const phone = this.resolveVerifiedPhone(user);
    if (!phone) {
      throw new BadRequestException(
        "برای افزودن کلید عبور ابتدا شماره موبایل تأییدشده ثبت کنید",
      );
    }

    const attemptId = randomUUID();
    const code = await this.issuePasskeyCode({
      purpose: "register",
      userId,
      sessionId,
      attemptId,
      phone,
    });

    return {
      sent: true,
      expiresIn: this.codeTtlSeconds,
      attemptId,
      mode: this.smsMode,
      ...(this.otpDevMode ? { devCode: code } : {}),
    };
  }

  async createRegistrationOptions(
    userId: string,
    sid: string | undefined,
    attemptId: string,
    code: string,
    ip: string,
  ): Promise<PasskeyRegistrationOptionsResult> {
    const sessionId = this.requireSid(sid);
    await this.enforceVerifyRateLimit(userId, ip);

    const key = this.codeKey("register", userId, sessionId, attemptId);
    const record = await this.consumeCode(
      key,
      this.hashCode("register", userId, sessionId, attemptId, code),
    );
    if (!record) {
      throw new UnauthorizedException(INVALID_CODE_ERROR);
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        phone: true,
        status: true,
        passkeyUserHandle: true,
        passkeys: {
          select: { credentialId: true, transports: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!user) {
      throw new UnauthorizedException("کاربر یافت نشد");
    }
    if (user.status === "SUSPENDED") {
      throw new UnauthorizedException("حساب کاربری شما مسدود شده است");
    }

    const userHandle = await this.ensureUserHandle(
      userId,
      user.passkeyUserHandle,
    );
    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpId,
      userName: user.id,
      userID: Uint8Array.from(Buffer.from(userHandle, "base64url")),
      userDisplayName: this.displayNameForAuthenticator(user),
      attestationType: "none",
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required",
      },
      excludeCredentials: user.passkeys.map((passkey) => ({
        id: passkey.credentialId,
        transports: passkey.transports,
      })),
    });

    const grantId = randomUUID();
    await this.redis.set(
      this.grantKey(userId, sessionId, attemptId),
      JSON.stringify({ grantId } satisfies PasskeyGrantRecord),
      this.grantTtlSeconds,
    );
    await this.redis.set(
      this.challengeKey("register", userId, sessionId, attemptId),
      JSON.stringify({
        challenge: options.challenge,
        grantId,
      } satisfies PasskeyChallengeRecord),
      this.challengeTtlSeconds,
    );

    return { options, grantId, attemptId };
  }

  async verifyRegistration(
    userId: string,
    sid: string | undefined,
    attemptId: string,
    grantId: string,
    response: Record<string, unknown>,
    ip: string,
  ) {
    const sessionId = this.requireSid(sid);
    await this.enforceVerifyRateLimit(userId, ip);
    this.assertResponseSize(response);

    const challengeRaw = await this.redis.getDel(
      this.challengeKey("register", userId, sessionId, attemptId),
    );
    const grantRaw = await this.redis.getDel(
      this.grantKey(userId, sessionId, attemptId),
    );
    if (!challengeRaw || !grantRaw) {
      throw new BadRequestException(EXPIRED_REGISTRATION_ERROR);
    }

    const challenge = this.parseJson<PasskeyChallengeRecord>(challengeRaw);
    const grant = this.parseJson<PasskeyGrantRecord>(grantRaw);
    if (
      !challenge?.challenge ||
      challenge.grantId !== grantId ||
      grant?.grantId !== grantId
    ) {
      throw new BadRequestException(EXPIRED_REGISTRATION_ERROR);
    }

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response: response as unknown as RegistrationResponseJSON,
        expectedChallenge: challenge.challenge,
        expectedOrigin: this.origins,
        expectedRPID: this.rpId,
        requireUserVerification: true,
      });
    } catch (error) {
      this.logger.warn(
        `Passkey registration verification failed: ${this.safeErrorName(error)}`,
      );
      throw new BadRequestException(GENERIC_REGISTER_ERROR);
    }
    if (!verification.verified || !verification.registrationInfo) {
      throw new BadRequestException(GENERIC_REGISTER_ERROR);
    }

    const info = verification.registrationInfo;
    let saved;
    try {
      saved = await this.prisma.passkeyCredential.create({
        data: {
          userId,
          credentialId: info.credential.id,
          publicKey: Buffer.from(info.credential.publicKey).toString("base64url"),
          counter: BigInt(info.credential.counter),
          transports: info.credential.transports ?? [],
          deviceType: info.credentialDeviceType,
          backedUp: info.credentialBackedUp,
          name:
            info.credentialDeviceType === "multiDevice"
              ? "کلید عبور همگام‌شده"
              : "کلید عبور این دستگاه",
        },
        select: {
          id: true,
          name: true,
          deviceType: true,
          backedUp: true,
          transports: true,
          createdAt: true,
          lastUsedAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new BadRequestException(GENERIC_REGISTER_ERROR);
      }
      throw error;
    }

    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.passkey.register",
      summary: "افزودن کلید عبور جدید به حساب کاربر",
      actorId: userId,
      targetType: "passkey",
      targetId: saved.id,
      metadata: {
        deviceType: saved.deviceType,
        backedUp: saved.backedUp,
      },
    });
    await this.notifySecurityChange(
      userId,
      "security.passkey.added",
      "افزودن کلید عبور",
      "یک کلید عبور جدید به حساب شما اضافه شد. اگر شما این کار را انجام نداده‌اید، فوراً وارد حساب شوید و آن را حذف کنید.",
    );

    return { passkey: saved };
  }

  async createLoginOptions(ip: string): Promise<PasskeyLoginOptionsResult> {
    await this.enforceLoginRateLimit(ip);
    const bindingId = randomUUID();
    const options = await generateAuthenticationOptions({
      rpID: this.rpId,
      allowCredentials: [],
      userVerification: "required",
    });
    await this.redis.set(
      this.loginChallengeKey(bindingId),
      JSON.stringify({
        challenge: options.challenge,
      } satisfies PasskeyChallengeRecord),
      this.challengeTtlSeconds,
    );
    return {
      options,
      bindingId,
      ttlSeconds: this.challengeTtlSeconds,
    };
  }

  async verifyLogin(
    response: Record<string, unknown>,
    bindingId: string | undefined,
    ip: string,
  ): Promise<{ userId: string }> {
    await this.enforceLoginRateLimit(ip);
    const { userId, credentialId } = await this.verifyAssertion(
      response,
      bindingId,
    );

    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.passkey.login",
      summary: "ورود موفق با کلید عبور",
      actorId: userId,
      targetType: "passkey",
      targetId: credentialId,
    });

    return { userId };
  }

  /**
   * Starts a cross-device QR handoff. The laptop receives a public `handoffId`
   * (encoded in the QR) plus a private `secret` (kept in an HttpOnly cookie) so
   * only the browser that started the handoff can claim the resulting session.
   */
  async startHandoff(ip: string): Promise<PasskeyHandoffStartResult> {
    await this.enforceRateLimit(
      `passkey:handoff:start:ip:${ip}`,
      this.handoffLimit,
      this.rateWindowSeconds,
    );
    const handoffId = randomBytes(24).toString("base64url");
    const secret = randomBytes(32).toString("base64url");
    await this.redis.set(
      this.handoffKey(handoffId),
      JSON.stringify({
        secretHash: this.hashSecret(secret),
        status: "pending",
        createdAt: Date.now(),
      } satisfies PasskeyHandoffRecord),
      this.handoffTtlSeconds,
    );
    return { handoffId, secret, expiresIn: this.handoffTtlSeconds };
  }

  /**
   * Builds authentication options for the phone that scanned the handoff QR.
   * The challenge is bound to the phone's browser via `bindingId` and to the
   * specific handoff so it cannot be replayed against another handoff.
   */
  async createHandoffAuthOptions(
    handoffId: string,
    ip: string,
  ): Promise<PasskeyLoginOptionsResult> {
    await this.enforceLoginRateLimit(ip);
    this.assertHandoffId(handoffId);
    const record = await this.readHandoff(handoffId);
    if (!record || record.status !== "pending") {
      throw new BadRequestException(HANDOFF_EXPIRED_ERROR);
    }

    const bindingId = randomUUID();
    const options = await generateAuthenticationOptions({
      rpID: this.rpId,
      allowCredentials: [],
      userVerification: "required",
    });
    await this.redis.set(
      this.loginChallengeKey(bindingId),
      JSON.stringify({
        challenge: options.challenge,
        handoffId,
      } satisfies PasskeyChallengeRecord),
      this.challengeTtlSeconds,
    );
    return {
      options,
      bindingId,
      ttlSeconds: this.challengeTtlSeconds,
    };
  }

  /**
   * Verifies the phone's passkey assertion and marks the handoff approved. The
   * account is derived from the verified credential, never from client input.
   */
  async verifyHandoffAuth(
    handoffId: string,
    response: Record<string, unknown>,
    bindingId: string | undefined,
    ip: string,
  ): Promise<{ ok: boolean }> {
    await this.enforceLoginRateLimit(ip);
    this.assertHandoffId(handoffId);
    const { userId, credentialId } = await this.verifyAssertion(
      response,
      bindingId,
      handoffId,
    );

    const approved = await this.redis.eval<number>(
      APPROVE_HANDOFF_SCRIPT,
      [this.handoffKey(handoffId)],
      [userId, String(this.handoffTtlSeconds)],
    );
    if (!approved) {
      throw new UnauthorizedException(HANDOFF_EXPIRED_ERROR);
    }

    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.passkey.handoff.approve",
      summary: "تأیید ورود با QR از دستگاه دیگر",
      actorId: userId,
      targetType: "passkey",
      targetId: credentialId,
    });

    return { ok: true };
  }

  /**
   * Polled by the laptop that started the handoff. Verifies the laptop's cookie
   * secret, then atomically consumes an approved handoff exactly once.
   */
  async pollHandoff(
    handoffId: string,
    secret: string | undefined,
    ip: string,
  ): Promise<PasskeyHandoffPollResult> {
    await this.enforceRateLimit(
      `passkey:handoff:poll:ip:${ip}`,
      this.handoffPollLimit,
      this.rateWindowSeconds,
    );
    this.assertHandoffId(handoffId);
    if (!secret) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const result = await this.redis.eval<string>(
      POLL_HANDOFF_SCRIPT,
      [this.handoffKey(handoffId)],
      [this.hashSecret(secret)],
    );
    if (result === "forbidden") {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    if (result === "pending") {
      return { status: "pending" };
    }
    if (typeof result === "string" && result.startsWith("approved:")) {
      const userId = result.slice("approved:".length);
      if (userId) {
        return { status: "approved", userId };
      }
    }
    return { status: "expired" };
  }

  private async verifyAssertion(
    response: Record<string, unknown>,
    bindingId: string | undefined,
    expectedHandoffId?: string,
  ): Promise<{ userId: string; credentialId: string }> {
    this.assertResponseSize(response);
    if (!bindingId) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const raw = await this.redis.getDel(this.loginChallengeKey(bindingId));
    if (!raw) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    const challenge = this.parseJson<PasskeyChallengeRecord>(raw);
    if (!challenge?.challenge) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    if ((challenge.handoffId ?? null) !== (expectedHandoffId ?? null)) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const authResponse = response as unknown as AuthenticationResponseJSON;
    const credential = await this.prisma.passkeyCredential.findUnique({
      where: { credentialId: authResponse.id },
      include: {
        user: {
          select: {
            id: true,
            status: true,
            deletedAt: true,
            passkeyUserHandle: true,
          },
        },
      },
    });
    if (
      !credential ||
      !credential.user ||
      credential.user.deletedAt ||
      credential.user.status === "SUSPENDED"
    ) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    const providedHandle = authResponse.response?.userHandle;
    const expectedHandle = credential.user.passkeyUserHandle;
    if (
      !providedHandle ||
      !expectedHandle ||
      !this.safeEqual(providedHandle, expectedHandle)
    ) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response: authResponse,
        expectedChallenge: challenge.challenge,
        expectedOrigin: this.origins,
        expectedRPID: this.rpId,
        credential: {
          id: credential.credentialId,
          publicKey: Uint8Array.from(
            Buffer.from(credential.publicKey, "base64url"),
          ),
          counter: Number(credential.counter),
          transports: credential.transports,
        },
        requireUserVerification: true,
      });
    } catch (error) {
      this.logger.warn(
        `Passkey login verification failed: ${this.safeErrorName(error)}`,
      );
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }
    if (!verification.verified) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    await this.prisma.passkeyCredential.update({
      where: { id: credential.id },
      data: {
        counter: BigInt(verification.authenticationInfo.newCounter),
        lastUsedAt: new Date(),
        deviceType: verification.authenticationInfo.credentialDeviceType,
        backedUp: verification.authenticationInfo.credentialBackedUp,
      },
    });

    return { userId: credential.userId, credentialId: credential.id };
  }

  async requestDeleteCode(
    userId: string,
    sid: string | undefined,
    passkeyId: string,
    ip: string,
  ): Promise<PasskeyRegistrationRequestResult> {
    const sessionId = this.requireSid(sid);
    await this.enforceRequestRateLimit(userId, ip);

    const passkey = await this.prisma.passkeyCredential.findFirst({
      where: { id: passkeyId, userId },
      select: { id: true },
    });
    if (!passkey) {
      throw new NotFoundException("کلید عبور یافت نشد");
    }

    const user = await this.getUserWithPhone(userId);
    const phone = this.resolveVerifiedPhone(user);
    if (!phone) {
      throw new BadRequestException(
        "برای حذف کلید عبور ابتدا شماره موبایل تأییدشده ثبت کنید",
      );
    }

    const attemptId = randomUUID();
    const code = await this.issuePasskeyCode({
      purpose: "delete",
      userId,
      sessionId,
      attemptId,
      phone,
      targetId: passkeyId,
    });

    return {
      sent: true,
      expiresIn: this.codeTtlSeconds,
      attemptId,
      mode: this.smsMode,
      ...(this.otpDevMode ? { devCode: code } : {}),
    };
  }

  async deletePasskey(
    userId: string,
    sid: string | undefined,
    passkeyId: string,
    attemptId: string,
    code: string,
    ip: string,
  ): Promise<{ success: boolean }> {
    const sessionId = this.requireSid(sid);
    await this.enforceVerifyRateLimit(userId, ip);

    const key = this.codeKey("delete", userId, sessionId, attemptId);
    const record = await this.consumeCode(
      key,
      this.hashCode("delete", userId, sessionId, attemptId, code),
    );
    if (!record) {
      throw new UnauthorizedException(INVALID_CODE_ERROR);
    }
    if (record.targetId !== passkeyId) {
      throw new BadRequestException("درخواست حذف کلید عبور نامعتبر است");
    }

    const deleted = await this.prisma.passkeyCredential.deleteMany({
      where: { id: passkeyId, userId },
    });
    if (deleted.count === 0) {
      throw new NotFoundException("کلید عبور یافت نشد");
    }

    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.passkey.delete",
      summary: "حذف کلید عبور از حساب کاربر",
      actorId: userId,
      targetType: "passkey",
      targetId: passkeyId,
    });
    await this.notifySecurityChange(
      userId,
      "security.passkey.removed",
      "حذف کلید عبور",
      "یک کلید عبور از حساب شما حذف شد. اگر شما این کار را انجام نداده‌اید، فوراً وارد حساب شوید و امنیت حساب را بررسی کنید.",
    );

    return { success: true };
  }

  private async ensureUserHandle(
    userId: string,
    existing: string | null,
  ): Promise<string> {
    if (existing) {
      return existing;
    }
    const handle = randomBytes(32).toString("base64url");
    await this.prisma.user.updateMany({
      where: { id: userId, passkeyUserHandle: null },
      data: { passkeyUserHandle: handle },
    });
    const updated = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passkeyUserHandle: true },
    });
    if (!updated?.passkeyUserHandle) {
      throw new BadRequestException(GENERIC_REGISTER_ERROR);
    }
    return updated.passkeyUserHandle;
  }

  private async getUserWithPhone(userId: string): Promise<UserWithPhone> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        status: true,
        phones: { select: { phone: true, isPrimary: true } },
      },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    if (user.status === "SUSPENDED") {
      throw new UnauthorizedException("حساب کاربری شما مسدود شده است");
    }
    return user;
  }

  private resolveVerifiedPhone(user: UserWithPhone): string | null {
    if (user.phone?.trim()) {
      return user.phone.trim();
    }
    const primary = user.phones.find((item) => item.isPrimary);
    return primary?.phone ?? user.phones[0]?.phone ?? null;
  }

  private displayNameForAuthenticator(user: {
    fullName: string;
    phone: string | null;
  }): string {
    const name = user.fullName?.trim();
    if (name && name !== user.phone) {
      return name;
    }
    return "کاربر شمالی‌کارت";
  }

  private async issuePasskeyCode(params: {
    purpose: PasskeyPurpose;
    userId: string;
    sessionId: string;
    attemptId: string;
    phone: string;
    targetId?: string;
  }): Promise<string> {
    const { purpose, userId, sessionId, attemptId, phone, targetId } = params;
    const key = this.codeKey(purpose, userId, sessionId, attemptId);

    if (this.smsMode === "webotp") {
      const code = String(randomInt(10000, 100000));
      await this.storeCode(key, {
        hash: this.hashCode(purpose, userId, sessionId, attemptId, code),
        attempts: 0,
        ...(targetId ? { targetId } : {}),
      });
      try {
        const sent = await this.sendPasskeyCode(
          phone,
          code,
          purpose === "delete" ? "delete" : "add",
        );
        if (!sent && !this.otpDevMode) {
          await this.redis.delete(key);
          throw new ServiceUnavailableException(
            "سرویس ارسال پیامک در دسترس نیست",
          );
        }
      } catch (error) {
        await this.redis.delete(key);
        if (!this.otpDevMode) {
          throw error;
        }
        this.logger.warn(
          `Passkey SMS delivery failed in dev mode: ${this.safeErrorName(error)}`,
        );
      }
      return code;
    }

    // `otp` mode: reuse the same ready-made MeliPayamak OTP endpoint as login.
    // The provider generates and sends the code; we only store its hash.
    let code: string | null = null;
    if (this.otpDelivery.smsConfigured) {
      try {
        code = await this.otpDelivery.sendSmsOtp(
          phone,
          this.otpWith || undefined,
        );
      } catch (error) {
        if (!this.otpDevMode) {
          throw error;
        }
        this.logger.warn(
          `Passkey OTP delivery failed in dev mode: ${this.safeErrorName(error)}`,
        );
      }
    }
    if (!code) {
      if (!this.otpDevMode) {
        throw new ServiceUnavailableException(
          "سرویس ارسال پیامک در دسترس نیست",
        );
      }
      code = String(randomInt(10000, 100000));
    }
    await this.storeCode(key, {
      hash: this.hashCode(purpose, userId, sessionId, attemptId, code),
      attempts: 0,
      ...(targetId ? { targetId } : {}),
    });
    return code;
  }

  private async sendPasskeyCode(
    phone: string,
    code: string,
    action: PasskeySmsAction,
  ): Promise<boolean> {
    const bodyId = action === "delete" ? this.deleteSmsBodyId : this.smsBodyId;
    if (bodyId && this.sms.isSharedEnabled) {
      const result = await this.sms.sendShared(bodyId, phone, [
        code,
        this.webOtpDomain,
      ]);
      if (!result.ok) {
        throw new ServiceUnavailableException(
          "ارسال پیامک ناموفق بود، دوباره تلاش کنید",
        );
      }
      return true;
    }
    if (this.sms.isEnabled) {
      const result = await this.sms.send(
        phone,
        this.buildPasskeySmsText(code, action),
      );
      if (!result.ok) {
        throw new ServiceUnavailableException(
          "ارسال پیامک ناموفق بود، دوباره تلاش کنید",
        );
      }
      return true;
    }
    return false;
  }

  private buildPasskeySmsText(
    code: string,
    action: PasskeySmsAction,
  ): string {
    const verb = action === "delete" ? "حذف کلید عبور از" : "افزودن کلید عبور به";
    return [
      `کد ${verb} حساب شما: ${code} . اگر درخواست نداده‌اید، کد را وارد یا برای کسی ارسال نکنید.`,
      `@${this.webOtpDomain} #${code}`,
    ].join("\n");
  }

  private async notifySecurityChange(
    userId: string,
    eventKey: string,
    title: string,
    body: string,
  ): Promise<void> {
    try {
      const user = await this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: { phone: true, email: true },
      });
      await this.prisma.notification.create({
        data: {
          userId,
          eventKey,
          title,
          body,
          link: "/dashboard/profile#security",
        },
      });
      if (user?.phone && this.sms.isEnabled) {
        const result = await this.sms.send(user.phone, body);
        if (!result.ok) {
          this.logger.warn(
            `Passkey security SMS failed: ${result.error ?? "unknown"}`,
          );
        }
      }
      if (user?.email && this.mail.isEnabled) {
        await this.mail.sendMessage(user.email, title, body);
      }
    } catch (error) {
      this.logger.warn(
        `Passkey security notification failed: ${this.safeErrorName(error)}`,
      );
    }
  }

  private async storeCode(
    key: string,
    record: PasskeyCodeRecord,
  ): Promise<void> {
    await this.redis.set(
      key,
      JSON.stringify(record),
      this.codeTtlSeconds,
    );
  }

  private async consumeCode(
    key: string,
    providedHash: string,
  ): Promise<PasskeyCodeRecord | null> {
    const raw = await this.redis.eval<string | null>(
      CONSUME_CODE_SCRIPT,
      [key],
      [providedHash, String(PASSKEY_CODE_MAX_ATTEMPTS)],
    );
    if (!raw) {
      return null;
    }
    return this.parseJson<PasskeyCodeRecord>(raw);
  }

  private hashCode(
    purpose: PasskeyPurpose,
    userId: string,
    sid: string,
    attemptId: string,
    code: string,
  ): string {
    return createHmac("sha256", this.otpPepper)
      .update(`passkey:${purpose}:${userId}:${sid}:${attemptId}:${code}`)
      .digest("hex");
  }

  private codeKey(
    purpose: PasskeyPurpose,
    userId: string,
    sid: string,
    attemptId: string,
  ): string {
    return `passkey:code:${purpose}:${userId}:${sid}:${attemptId}`;
  }

  private grantKey(
    userId: string,
    sid: string,
    attemptId: string,
  ): string {
    return `passkey:grant:reg:${userId}:${sid}:${attemptId}`;
  }

  private challengeKey(
    operation: "register",
    userId: string,
    sid: string,
    attemptId: string,
  ): string {
    return `passkey:challenge:${operation}:${userId}:${sid}:${attemptId}`;
  }

  private loginChallengeKey(bindingId: string): string {
    return `passkey:challenge:login:${bindingId}`;
  }

  private handoffKey(handoffId: string): string {
    return `passkey:handoff:${handoffId}`;
  }

  private hashSecret(secret: string): string {
    return createHash("sha256").update(secret).digest("hex");
  }

  private assertHandoffId(handoffId: string): void {
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(handoffId)) {
      throw new BadRequestException("درخواست ورود با QR نامعتبر است");
    }
  }

  private async readHandoff(
    handoffId: string,
  ): Promise<PasskeyHandoffRecord | null> {
    const raw = await this.redis.get(this.handoffKey(handoffId));
    if (!raw) {
      return null;
    }
    return this.parseJson<PasskeyHandoffRecord>(raw);
  }

  private requireSid(sid: string | undefined): string {
    if (!sid) {
      throw new UnauthorizedException("نشست نامعتبر است");
    }
    return sid;
  }

  private assertResponseSize(response: unknown): void {
    try {
      const size = Buffer.byteLength(JSON.stringify(response ?? {}), "utf8");
      if (size > MAX_WEBAUTHN_RESPONSE_BYTES) {
        throw new BadRequestException("پاسخ کلید عبور نامعتبر است");
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException("پاسخ کلید عبور نامعتبر است");
    }
  }

  private parseJson<T>(raw: string): T | null {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }

  private safeErrorName(error: unknown): string {
    return error instanceof Error ? error.name : "unknown";
  }

  private async enforceRequestRateLimit(
    userId: string,
    ip: string,
  ): Promise<void> {
    await this.enforceRateLimit(
      `passkey:req:user:${userId}`,
      this.requestLimit,
      this.rateWindowSeconds,
    );
    await this.enforceRateLimit(
      `passkey:req:ip:${ip}`,
      this.requestLimit * 10,
      this.rateWindowSeconds,
    );
  }

  private async enforceVerifyRateLimit(
    userId: string,
    ip: string,
  ): Promise<void> {
    await this.enforceRateLimit(
      `passkey:verify:user:${userId}`,
      this.verifyLimit,
      this.rateWindowSeconds,
    );
    await this.enforceRateLimit(
      `passkey:verify:ip:${ip}`,
      this.verifyLimit * 10,
      this.rateWindowSeconds,
    );
  }

  private async enforceLoginRateLimit(ip: string): Promise<void> {
    await this.enforceRateLimit(
      `passkey:login:ip:${ip}`,
      this.loginLimit,
      this.rateWindowSeconds,
    );
  }

  private async enforceRateLimit(
    key: string,
    limit: number,
    ttlSeconds: number,
  ): Promise<void> {
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, ttlSeconds);
    }
    if (count > limit) {
      throw new HttpException(
        "تعداد درخواست‌ها بیش از حد مجاز است، کمی بعد دوباره تلاش کنید",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
