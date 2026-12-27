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
import { JwtService } from "@nestjs/jwt";
import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import {
  SessionContext,
  SessionInfo,
  SessionStore,
} from "../../common/auth/session.store";
import { PrismaService } from "../../common/prisma/prisma.service";
import { RedisService } from "../../common/redis/redis.service";
import { AuditLogCategory, Prisma } from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import { RequestOtpDto } from "./dto/request-otp.dto";
import { VerifyOtpDto } from "./dto/verify-otp.dto";
import { RequestEmailOtpDto } from "./dto/request-email-otp.dto";
import { VerifyEmailOtpDto } from "./dto/verify-email-otp.dto";
import { OtpChannel, OtpDeliveryService } from "./otp-delivery.service";

const OTP_TTL_SECONDS = 120;
const OTP_MAX_ATTEMPTS = 5;
const EMAIL_LOGIN_REQUIRES_PROFILE =
  "ورود با ایمیل فقط برای کاربرانی ممکن است که ایمیل خود را در پروفایل ثبت کرده‌اند؛ ابتدا با شماره موبایل وارد شوید";

export interface TokenUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult {
  user: TokenUser;
  tokens: AuthTokens;
}

export interface UserSession extends SessionInfo {
  isCurrent: boolean;
}

export interface RequestOtpResult {
  sent: boolean;
  expiresIn: number;
  channels: OtpChannel[];
  notBaleUser?: boolean;
  devCode?: string;
}

export interface JoinProfile {
  nationalId: string;
  fullName: string;
  phone: string;
}

interface OtpRecord {
  hash: string;
  attempts: number;
}

interface RefreshPayload {
  sub: string;
  role: string;
  typ: "refresh";
  jti: string;
}

type OtpIdentifier = { field: "phone" | "email"; value: string };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;
  private readonly otpPepper: string;
  private readonly otpDevMode: boolean;
  private readonly otpRateWindowSeconds: number;
  private readonly otpRequestPhoneLimit: number;
  private readonly otpRequestIpLimit: number;
  private readonly otpVerifyIpLimit: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
    private readonly sessions: SessionStore,
    private readonly otpDelivery: OtpDeliveryService,
    private readonly auditLog: AuditLogService,
    config: ConfigService,
  ) {
    this.refreshSecret =
      config.get<string>("auth.refreshSecret") ?? "change-me:refresh";
    this.accessTtlSeconds = config.get<number>("auth.accessTtlSeconds") ?? 900;
    this.refreshTtlSeconds =
      config.get<number>("auth.refreshTtlSeconds") ?? 2592000;
    this.otpPepper = config.get<string>("auth.otpPepper") ?? "change-me";
    this.otpDevMode = config.get<boolean>("otpDevMode") === true;
    this.otpRateWindowSeconds =
      config.get<number>("auth.otpRate.windowSeconds") ?? 600;
    this.otpRequestPhoneLimit =
      config.get<number>("auth.otpRate.requestPhoneLimit") ?? 10;
    this.otpRequestIpLimit =
      config.get<number>("auth.otpRate.requestIpLimit") ?? 60;
    this.otpVerifyIpLimit =
      config.get<number>("auth.otpRate.verifyIpLimit") ?? 60;
  }

  async requestOtp(
    dto: RequestOtpDto,
    ip: string,
  ): Promise<RequestOtpResult> {
    await this.enforceRateLimit(
      `otp:req:phone:${dto.phone}`,
      this.otpRequestPhoneLimit,
      this.otpRateWindowSeconds,
    );
    await this.enforceRateLimit(
      `otp:req:ip:${ip}`,
      this.otpRequestIpLimit,
      this.otpRateWindowSeconds,
    );

    const channel = dto.channel ?? "bale";
    const channels: OtpChannel[] = [];
    let code: string | null = null;

    if (channel === "bale") {
      code = String(randomInt(10000, 100000));
      const baleResult = await this.otpDelivery.sendBaleOtp(dto.phone, code);
      if (baleResult.sent) {
        channels.push("bale");
      } else if (!this.otpDevMode) {
        return {
          sent: false,
          expiresIn: 0,
          channels: [],
          notBaleUser: baleResult.notBaleUser,
        };
      }
    } else {
      if (this.otpDelivery.smsConfigured) {
        try {
          code = await this.otpDelivery.sendSmsOtp(dto.phone);
          channels.push("sms");
        } catch (error) {
          if (!this.otpDevMode) {
            throw error;
          }
          this.logger.warn(
            `SMS delivery failed in dev mode, using local code: ${String(error)}`,
          );
        }
      }

      if (!code) {
        if (!this.otpDevMode) {
          throw new ServiceUnavailableException(
            "سرویس ارسال کد تأیید در دسترس نیست",
          );
        }
        code = String(randomInt(10000, 100000));
      }
    }

    await this.storeOtp(dto.role, dto.phone, code);

    return {
      sent: true,
      expiresIn: OTP_TTL_SECONDS,
      channels,
      ...(this.otpDevMode ? { devCode: code } : {}),
    };
  }

  async verifyOtp(
    dto: VerifyOtpDto,
    ip: string,
    userAgent?: string | null,
  ): Promise<AuthResult> {
    await this.enforceRateLimit(
      `otp:verify:ip:${ip}`,
      this.otpVerifyIpLimit,
      this.otpRateWindowSeconds,
    );

    await this.consumeOtp(dto.role, dto.phone, dto.code);

    const account = await this.resolveAccount(
      dto.role,
      { field: "phone", value: dto.phone },
      "ورود ادمین با این شماره مجاز نیست",
    );

    return this.finalizeLogin(account, { ip, userAgent });
  }

  /**
   * Verifies an OTP for a business-join flow and resolves the account by
   * national ID (the canonical identity), not by phone.
   */
  async verifyJoinOtp(
    dto: VerifyOtpDto,
    ip: string,
    profile: JoinProfile,
    userAgent?: string | null,
  ): Promise<AuthResult> {
    await this.enforceRateLimit(
      `otp:verify:ip:${ip}`,
      this.otpVerifyIpLimit,
      this.otpRateWindowSeconds,
    );

    await this.consumeOtp(dto.role, dto.phone, dto.code);

    const account = await this.resolveAccountByNationalId(profile);
    return this.finalizeLogin(account, { ip, userAgent });
  }

  async requestEmailOtp(
    dto: RequestEmailOtpDto,
    ip: string,
  ): Promise<RequestOtpResult> {
    await this.enforceRateLimit(
      `otp:req:email:${dto.email}`,
      this.otpRequestPhoneLimit,
      this.otpRateWindowSeconds,
    );
    await this.enforceRateLimit(
      `otp:req:ip:${ip}`,
      this.otpRequestIpLimit,
      this.otpRateWindowSeconds,
    );

    // Email login is only available for accounts that already registered an
    // email in their profile; first-time registration must use a phone number.
    const existing = await this.prisma.user.findFirst({
      where: { email: dto.email, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new UnauthorizedException(
        dto.role === "ADMIN"
          ? "ورود ادمین با این ایمیل مجاز نیست"
          : EMAIL_LOGIN_REQUIRES_PROFILE,
      );
    }

    const channels: OtpChannel[] = [];
    const code = String(randomInt(10000, 100000));

    if (this.otpDelivery.emailConfigured) {
      try {
        await this.otpDelivery.sendEmailOtp(dto.email, code);
        channels.push("email");
      } catch (error) {
        if (!this.otpDevMode) {
          throw error;
        }
        this.logger.warn(
          `Email delivery failed in dev mode, using dev code: ${String(error)}`,
        );
      }
    } else if (!this.otpDevMode) {
      throw new ServiceUnavailableException("سرویس ایمیل در دسترس نیست");
    }

    await this.storeOtp(dto.role, dto.email, code);

    return {
      sent: true,
      expiresIn: OTP_TTL_SECONDS,
      channels,
      ...(this.otpDevMode ? { devCode: code } : {}),
    };
  }

  async verifyEmailOtp(
    dto: VerifyEmailOtpDto,
    ip: string,
    userAgent?: string | null,
  ): Promise<AuthResult> {
    await this.enforceRateLimit(
      `otp:verify:ip:${ip}`,
      this.otpVerifyIpLimit,
      this.otpRateWindowSeconds,
    );

    await this.consumeOtp(dto.role, dto.email, dto.code);

    const account = await this.resolveAccount(
      dto.role,
      { field: "email", value: dto.email },
      "ورود ادمین با این ایمیل مجاز نیست",
    );

    return this.finalizeLogin(account, { ip, userAgent });
  }

  /**
   * Sends a verification code to a new email address for an authenticated
   * user. The code is stored under a user-scoped key so it cannot be confused
   * with the login OTP for the same address.
   */
  async requestEmailChangeOtp(
    userId: string,
    email: string,
    ip: string,
  ): Promise<RequestOtpResult> {
    await this.enforceRateLimit(
      `otp:email-change:req:user:${userId}`,
      this.otpRequestPhoneLimit,
      this.otpRateWindowSeconds,
    );
    await this.enforceRateLimit(
      `otp:req:ip:${ip}`,
      this.otpRequestIpLimit,
      this.otpRateWindowSeconds,
    );

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { email: true },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    if (user.email === email) {
      throw new BadRequestException("این ایمیل در حال حاضر ثبت شده است");
    }
    const existing = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true },
    });
    if (existing && existing.id !== userId) {
      throw new BadRequestException("این ایمیل قبلاً ثبت شده است");
    }

    const channels: OtpChannel[] = [];
    const code = String(randomInt(10000, 100000));

    if (this.otpDelivery.emailConfigured) {
      try {
        await this.otpDelivery.sendEmailOtp(email, code);
        channels.push("email");
      } catch (error) {
        if (!this.otpDevMode) {
          throw error;
        }
        this.logger.warn(
          `Email change delivery failed in dev mode, using dev code: ${String(error)}`,
        );
      }
    } else if (!this.otpDevMode) {
      throw new ServiceUnavailableException("سرویس ایمیل در دسترس نیست");
    }

    await this.storeOtp(this.emailChangeScope(userId), email, code);

    return {
      sent: true,
      expiresIn: OTP_TTL_SECONDS,
      channels,
      ...(this.otpDevMode ? { devCode: code } : {}),
    };
  }

  async verifyEmailChangeOtp(
    userId: string,
    email: string,
    code: string,
    ip: string,
  ): Promise<void> {
    await this.enforceRateLimit(
      `otp:verify:ip:${ip}`,
      this.otpVerifyIpLimit,
      this.otpRateWindowSeconds,
    );
    await this.enforceRateLimit(
      `otp:email-change:verify:user:${userId}`,
      this.otpVerifyIpLimit,
      this.otpRateWindowSeconds,
    );

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }

    await this.consumeOtp(this.emailChangeScope(userId), email, code);

    const existing = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true },
    });
    if (existing && existing.id !== userId) {
      throw new BadRequestException("این ایمیل قبلاً ثبت شده است");
    }

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { email },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new BadRequestException("این ایمیل قبلاً ثبت شده است");
      }
      throw error;
    }
    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.email.register",
      summary: `ثبت ایمیل ${email} در پروفایل کاربر`,
      actorId: userId,
      actorLabel: email,
      targetType: "user",
      targetId: userId,
      metadata: { email },
    });
  }

  private async consumeOtp(
    role: string,
    identifier: string,
    code: string,
  ): Promise<void> {
    const key = this.otpKey(role, identifier);
    const raw = await this.redis.get(key);
    if (!raw) {
      throw new UnauthorizedException("کد تأیید نادرست یا منقضی شده است");
    }

    let record: OtpRecord;
    try {
      record = JSON.parse(raw) as OtpRecord;
    } catch {
      await this.redis.delete(key);
      throw new UnauthorizedException("کد تأیید نادرست یا منقضی شده است");
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await this.redis.delete(key);
      throw new UnauthorizedException("کد تأیید نادرست یا منقضی شده است");
    }

    const matches = this.safeEqual(
      this.hashOtp(role, identifier, code),
      record.hash,
    );
    if (!matches) {
      record.attempts += 1;
      if (record.attempts >= OTP_MAX_ATTEMPTS) {
        await this.redis.delete(key);
      } else {
        const ttl = await this.redis.ttl(key);
        await this.redis.set(key, JSON.stringify(record), ttl > 0 ? ttl : 1);
      }
      throw new UnauthorizedException("کد تأیید نادرست یا منقضی شده است");
    }

    await this.redis.delete(key);
  }

  private async storeOtp(
    role: string,
    identifier: string,
    code: string,
  ): Promise<void> {
    const record: OtpRecord = {
      hash: this.hashOtp(role, identifier, code),
      attempts: 0,
    };
    await this.redis.set(
      this.otpKey(role, identifier),
      JSON.stringify(record),
      OTP_TTL_SECONDS,
    );
  }

  /**
   * Finds the account for a verified identifier (creating phone accounts on
   * first login) and enforces the admin-role and suspension rules. Email login
   * never creates an account: the email must already be registered in a
   * profile via the authenticated email-change flow.
   */
  private async resolveAccount(
    role: string,
    identifier: OtpIdentifier,
    adminError: string,
  ) {
    let user = await this.prisma.user.findFirst({
      where:
        identifier.field === "phone"
          ? { phone: identifier.value, deletedAt: null }
          : { email: identifier.value, deletedAt: null },
    });

    // A person may have several verified phones; any of them logs into the
    // same account (national ID is the real identity).
    if (!user && identifier.field === "phone") {
      const link = await this.prisma.userPhone.findUnique({
        where: { phone: identifier.value },
        include: { user: true },
      });
      if (link && !link.user.deletedAt) {
        user = link.user;
      }
    }

    if (role === "ADMIN" && (!user || user.role !== "ADMIN")) {
      throw new UnauthorizedException(adminError);
    }

    let account = user;
    let created = false;
    if (!account) {
      if (identifier.field === "email") {
        throw new UnauthorizedException(EMAIL_LOGIN_REQUIRES_PROFILE);
      }
      account = await this.prisma.user.create({
        data: {
          phone: identifier.value,
          fullName: identifier.value,
          role: "USER",
          status: "ACTIVE",
          phones: {
            create: { phone: identifier.value, isPrimary: true },
          },
        },
      });
      created = true;
    }

    if (account.status === "SUSPENDED") {
      throw new UnauthorizedException("حساب کاربری شما مسدود شده است");
    }

    if (created) {
      await this.auditLog.record({
        category: AuditLogCategory.AUTH,
        action: "auth.register",
        summary: `ثبت‌نام کاربر جدید با شماره موبایل ${account.phone ?? identifier.value}`,
        actorId: account.id,
        actorRole: account.role,
        actorLabel: account.phone ?? account.email ?? account.id,
        targetType: "user",
        targetId: account.id,
        targetLabel: account.phone ?? account.email ?? account.id,
      });
    }

    return account;
  }

  private async resolveAccountByNationalId(profile: JoinProfile) {
    const byNationalId = await this.prisma.user.findFirst({
      where: { nationalId: profile.nationalId, deletedAt: null },
    });

    if (byNationalId) {
      if (byNationalId.status === "SUSPENDED") {
        throw new UnauthorizedException("حساب کاربری شما مسدود شده است");
      }
      if (byNationalId.phone && byNationalId.phone !== profile.phone) {
        // The national ID is already linked to another phone; keep identity
        // stable and do not silently rewrite the phone.
        return byNationalId;
      }
      if (!byNationalId.phone) {
        await this.assertPhoneFree(profile.phone, byNationalId.id);
        const updated = await this.prisma.user.update({
          where: { id: byNationalId.id },
          data: { phone: profile.phone },
        });
        await this.prisma.userPhone.upsert({
          where: { phone: profile.phone },
          update: { userId: byNationalId.id },
          create: {
            userId: byNationalId.id,
            phone: profile.phone,
            isPrimary: true,
          },
        });
        return updated;
      }
      return byNationalId;
    }

    const byPhone = await this.prisma.user.findFirst({
      where: { phone: profile.phone, deletedAt: null },
    });

    if (byPhone) {
      if (byPhone.nationalId && byPhone.nationalId !== profile.nationalId) {
        throw new UnauthorizedException(
          "این شماره موبایل با کد ملی دیگری ثبت شده است",
        );
      }
      if (byPhone.status === "SUSPENDED") {
        throw new UnauthorizedException("حساب کاربری شما مسدود شده است");
      }
      const updated = await this.prisma.user.update({
        where: { id: byPhone.id },
        data: {
          nationalId: profile.nationalId,
          fullName:
            byPhone.fullName && byPhone.fullName !== byPhone.phone
              ? byPhone.fullName
              : profile.fullName,
        },
      });
      await this.prisma.userPhone.upsert({
        where: { phone: profile.phone },
        update: { userId: byPhone.id },
        create: { userId: byPhone.id, phone: profile.phone, isPrimary: true },
      });
      return updated;
    }

    return this.prisma.user.create({
      data: {
        nationalId: profile.nationalId,
        phone: profile.phone,
        fullName: profile.fullName,
        role: "USER",
        status: "ACTIVE",
        phones: {
          create: { phone: profile.phone, isPrimary: true },
        },
      },
    });
  }

  private async assertPhoneFree(phone: string, userId: string): Promise<void> {
    const owner = await this.prisma.user.findFirst({
      where: { phone, deletedAt: null, NOT: { id: userId } },
      select: { id: true },
    });
    if (owner) {
      throw new UnauthorizedException(
        "این شماره موبایل با کد ملی دیگری ثبت شده است",
      );
    }
  }

  private async finalizeLogin(account: {
    id: string;
    email: string | null;
    fullName: string;
    role: string;
  }, context?: SessionContext): Promise<AuthResult> {
    await this.prisma.user.update({
      where: { id: account.id },
      data: { lastLoginAt: new Date() },
    });
    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.login",
      summary: `ورود موفق کاربر ${account.fullName || account.email || account.id}`,
      actorId: account.id,
      actorRole: account.role,
      actorLabel: account.email || account.id,
    });

    return this.issueSession({
      id: account.id,
      email: account.email ?? "",
      fullName: account.fullName,
      role: account.role,
    }, context);
  }

  /**
   * Issues a fresh session for an existing user. Used when a national-ID
   * inquiry merges a new phone into an already-existing account.
   */
  async issueSessionForUser(
    userId: string,
    context?: SessionContext,
  ): Promise<AuthResult> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException("کاربر یافت نشد");
    }
    if (user.status === "SUSPENDED") {
      throw new UnauthorizedException("حساب کاربری شما مسدود شده است");
    }
    return this.finalizeLogin(user, context);
  }

  async refresh(
    refreshToken: string | undefined,
    ip?: string | null,
    userAgent?: string | null,
  ): Promise<AuthResult> {
    if (!refreshToken) {
      throw new UnauthorizedException("نشست منقضی شده است");
    }

    let payload: RefreshPayload;
    try {
      payload = this.jwt.verify<RefreshPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException("نشست منقضی شده است");
    }

    if (payload.typ !== "refresh" || !payload.jti || !payload.sub) {
      throw new UnauthorizedException("نشست نامعتبر است");
    }

    const record = await this.sessions.getRefresh(payload.jti);
    if (!record) {
      await this.sessions.revokeAll(payload.sub);
      throw new UnauthorizedException("نشست منقضی شده است");
    }

    if (!this.safeEqual(this.hashRefresh(refreshToken), record.hash)) {
      await this.sessions.revokeAll(payload.sub);
      throw new UnauthorizedException("نشست نامعتبر است");
    }

    await this.sessions.removeRefresh(payload.sub, payload.jti);

    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null },
      select: { id: true, email: true, fullName: true, role: true },
    });
    if (!user) {
      throw new UnauthorizedException("کاربر یافت نشد");
    }

    return this.issueSession({
      id: user.id,
      email: user.email ?? "",
      fullName: user.fullName,
      role: user.role,
    }, {
      sid: record.sid ?? payload.jti,
      createdAt: record.createdAt,
      ip: ip ?? record.ip ?? null,
      userAgent: userAgent ?? record.userAgent ?? null,
    });
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }
    try {
      const payload = this.jwt.verify<RefreshPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
      if (payload.typ === "refresh" && payload.jti && payload.sub) {
        await this.sessions.removeRefresh(payload.sub, payload.jti);
        await this.auditLog.record({
          category: AuditLogCategory.AUTH,
          action: "auth.logout",
          summary: "خروج کاربر از حساب",
          actorId: payload.sub,
        });
      }
    } catch {
      // Invalid or expired tokens are cleared from the client regardless.
    }
  }

  async listSessions(
    userId: string,
    currentSid?: string,
  ): Promise<UserSession[]> {
    const sessions = await this.sessions.listSessions(userId);
    return sessions.map((session) => ({
      ...session,
      isCurrent: Boolean(currentSid) && session.sid === currentSid,
    }));
  }

  async revokeSession(userId: string, sid: string): Promise<boolean> {
    const removed = await this.sessions.revokeSession(userId, sid);
    if (removed) {
      await this.auditLog.record({
        category: AuditLogCategory.AUTH,
        action: "auth.session.revoke",
        summary: "خروج از یک نشست (دستگاه)",
        actorId: userId,
        targetType: "session",
        targetId: sid,
      });
    }
    return removed;
  }

  async revokeAllSessions(userId: string): Promise<void> {
    await this.sessions.revokeAll(userId);
    await this.auditLog.record({
      category: AuditLogCategory.AUTH,
      action: "auth.session.revoke_all",
      summary: "خروج از همهٔ نشست‌ها",
      actorId: userId,
    });
  }

  private async issueSession(
    user: TokenUser,
    context: SessionContext = {},
  ): Promise<AuthResult> {
    const accessJti = randomUUID();
    const refreshJti = randomUUID();
    const sid = context.sid ?? randomUUID();

    const accessToken = this.jwt.sign(
      {
        sub: user.id,
        email: user.email,
        name: user.fullName,
        role: user.role,
        sid,
        typ: "access",
        jti: accessJti,
      },
      { expiresIn: this.accessTtlSeconds },
    );

    const refreshToken = this.jwt.sign(
      {
        sub: user.id,
        role: user.role,
        sid,
        typ: "refresh",
        jti: refreshJti,
      },
      { secret: this.refreshSecret, expiresIn: this.refreshTtlSeconds },
    );

    await this.sessions.saveRefresh(
      user.id,
      refreshJti,
      this.hashRefresh(refreshToken),
      this.refreshTtlSeconds,
      {
        sid,
        createdAt: context.createdAt,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
      },
    );

    return { user, tokens: { accessToken, refreshToken } };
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

  private otpKey(role: string, phone: string): string {
    return `otp:${role}:${phone}`;
  }

  private emailChangeScope(userId: string): string {
    return `email-change:${userId}`;
  }

  private hashOtp(role: string, phone: string, code: string): string {
    return createHmac("sha256", this.otpPepper)
      .update(`${role}:${phone}:${code}`)
      .digest("hex");
  }

  private hashRefresh(token: string): string {
    return createHmac("sha256", this.refreshSecret)
      .update(token)
      .digest("hex");
  }

  private safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }
}
