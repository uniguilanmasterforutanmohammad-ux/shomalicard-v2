import { Injectable, NotFoundException } from "@nestjs/common";
import { SecretCryptoService } from "../../common/crypto/secret-crypto.service";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  AuditLogCategory,
  PlatformAccountKind,
  Prisma,
} from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import {
  CreatePlatformAccountDto,
  QueryPlatformAccountsDto,
  UpdatePlatformAccountDto,
} from "./dto/platform-account.dto";

const VAULT_CONTEXT = "platform-account";

const listSelect = {
  id: true,
  title: true,
  kind: true,
  username: true,
  secretCipher: true,
  phone: true,
  url: true,
  loginUrl: true,
  usernameField: true,
  passwordField: true,
  notes: true,
  isActive: true,
  lastViewedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class PlatformAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: SecretCryptoService,
    private readonly audit: AuditLogService,
  ) {}

  async list(query: QueryPlatformAccountsDto) {
    const where: Prisma.PlatformAccountWhereInput = {};
    if (query.kind) {
      where.kind = query.kind as PlatformAccountKind;
    }
    if (query.search?.trim()) {
      const search = query.search.trim();
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { username: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
      ];
    }
    const rows = await this.prisma.platformAccount.findMany({
      where,
      select: listSelect,
      orderBy: [{ updatedAt: "desc" }],
    });
    return rows.map(({ secretCipher, ...row }) => ({
      ...row,
      hasSecret: Boolean(secretCipher),
    }));
  }

  async create(actor: string, dto: CreatePlatformAccountDto) {
    const created = await this.prisma.platformAccount.create({
      data: {
        title: dto.title.trim(),
        kind: dto.kind ?? PlatformAccountKind.OTHER,
        username: this.clean(dto.username),
        secretCipher: dto.secret
          ? this.crypto.encryptWithContext(VAULT_CONTEXT, dto.secret)
          : null,
        phone: this.clean(dto.phone),
        url: this.clean(dto.url),
        loginUrl: this.clean(dto.loginUrl),
        usernameField: this.clean(dto.usernameField),
        passwordField: this.clean(dto.passwordField),
        notes: this.clean(dto.notes),
        isActive: dto.isActive ?? true,
        createdById: actor,
      },
      select: listSelect,
    });
    await this.audit.record({
      category: AuditLogCategory.ADMIN,
      action: "platform.account.create",
      summary: `ساخت حساب پلتفرم «${created.title}»`,
      actorId: actor,
      targetType: "platform-account",
      targetId: created.id,
      targetLabel: created.title,
    });
    const { secretCipher, ...row } = created;
    return { ...row, hasSecret: Boolean(secretCipher) };
  }

  async update(actor: string, id: string, dto: UpdatePlatformAccountDto) {
    await this.assertExists(id);
    const updated = await this.prisma.platformAccount.update({
      where: { id },
      data: {
        title: dto.title?.trim(),
        kind: dto.kind,
        username: dto.username === undefined ? undefined : this.clean(dto.username),
        secretCipher:
          dto.secret === undefined
            ? undefined
            : dto.secret
              ? this.crypto.encryptWithContext(VAULT_CONTEXT, dto.secret)
              : null,
        phone: dto.phone === undefined ? undefined : this.clean(dto.phone),
        url: dto.url === undefined ? undefined : this.clean(dto.url),
        loginUrl: dto.loginUrl === undefined ? undefined : this.clean(dto.loginUrl),
        usernameField:
          dto.usernameField === undefined ? undefined : this.clean(dto.usernameField),
        passwordField:
          dto.passwordField === undefined ? undefined : this.clean(dto.passwordField),
        notes: dto.notes === undefined ? undefined : this.clean(dto.notes),
        isActive: dto.isActive,
      },
      select: listSelect,
    });
    await this.audit.record({
      category: AuditLogCategory.ADMIN,
      action: "platform.account.update",
      summary: `ویرایش حساب پلتفرم «${updated.title}»`,
      actorId: actor,
      targetType: "platform-account",
      targetId: id,
      targetLabel: updated.title,
    });
    const { secretCipher, ...row } = updated;
    return { ...row, hasSecret: Boolean(secretCipher) };
  }

  async remove(actor: string, id: string) {
    const existing = await this.prisma.platformAccount.findUnique({
      where: { id },
      select: { id: true, title: true },
    });
    if (!existing) {
      throw new NotFoundException("حساب پلتفرم یافت نشد");
    }
    await this.prisma.platformAccount.delete({ where: { id } });
    await this.audit.record({
      category: AuditLogCategory.ADMIN,
      action: "platform.account.delete",
      summary: `حذف حساب پلتفرم «${existing.title}»`,
      actorId: actor,
      targetType: "platform-account",
      targetId: id,
      targetLabel: existing.title,
    });
    return { id };
  }

  async reveal(actor: string, id: string) {
    const row = await this.prisma.platformAccount.findUnique({
      where: { id },
      select: { id: true, title: true, username: true, secretCipher: true },
    });
    if (!row) {
      throw new NotFoundException("حساب پلتفرم یافت نشد");
    }
    await this.prisma.platformAccount.update({
      where: { id },
      data: { lastViewedAt: new Date() },
    });
    await this.audit.record({
      category: AuditLogCategory.ADMIN,
      action: "platform.account.reveal",
      summary: `مشاهدهٔ گذرواژهٔ حساب پلتفرم «${row.title}»`,
      actorId: actor,
      targetType: "platform-account",
      targetId: id,
      targetLabel: row.title,
    });
    return {
      id: row.id,
      username: row.username,
      secret: row.secretCipher
        ? this.crypto.decryptWithContext(VAULT_CONTEXT, row.secretCipher)
        : null,
    };
  }

  async autoLogin(actor: string, id: string) {
    const row = await this.prisma.platformAccount.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        username: true,
        secretCipher: true,
        loginUrl: true,
        usernameField: true,
        passwordField: true,
      },
    });
    if (!row) {
      throw new NotFoundException("حساب پلتفرم یافت نشد");
    }
    const secret = row.secretCipher
      ? this.crypto.decryptWithContext(VAULT_CONTEXT, row.secretCipher)
      : null;
    let url = row.loginUrl ?? null;
    if (url && row.usernameField && row.username) {
      url = this.appendParam(url, row.usernameField, row.username);
    }
    if (url && row.passwordField && secret) {
      url = this.appendParam(url, row.passwordField, secret);
    }
    await this.audit.record({
      category: AuditLogCategory.ADMIN,
      action: "platform.account.autologin",
      summary: `ساخت لینک ورود خودکار برای حساب پلتفرم «${row.title}»`,
      actorId: actor,
      targetType: "platform-account",
      targetId: id,
      targetLabel: row.title,
    });
    return { id: row.id, username: row.username, secret, url };
  }

  private appendParam(rawUrl: string, key: string, value: string): string {
    try {
      const target = new URL(rawUrl);
      target.searchParams.set(key, value);
      return target.toString();
    } catch {
      const separator = rawUrl.includes("?") ? "&" : "?";
      return `${rawUrl}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
    }
  }

  private async assertExists(id: string): Promise<void> {
    const found = await this.prisma.platformAccount.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) {
      throw new NotFoundException("حساب پلتفرم یافت نشد");
    }
  }

  private clean(value?: string | null): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }
}
