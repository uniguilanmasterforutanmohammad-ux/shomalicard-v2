import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { AuditLogCategory, Prisma } from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { purgeSoftDeletedUsers } from "./user-purge.helper";

const profileSelect = {
  id: true,
  email: true,
  phone: true,
  nationalId: true,
  fullName: true,
  firstName: true,
  lastName: true,
  birthDate: true,
  identityVerifiedAt: true,
  licenseVerifiedAt: true,
  avatarUrl: true,
  role: true,
  status: true,
  createdAt: true,
  wallet: { select: { balance: true, isActive: true } },
} as const;

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === "test") {
      return;
    }
    try {
      const purged = await purgeSoftDeletedUsers(this.prisma);
      if (purged > 0) {
        this.logger.log(`Purged ${purged} soft-deleted user(s) on boot`);
      }
    } catch (error) {
      this.logger.warn(
        `Failed to purge soft-deleted users: ${String(error)}`,
      );
    }
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: profileSelect,
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { identityVerifiedAt: true },
    });
    if (
      current?.identityVerifiedAt &&
      (dto.fullName !== undefined ||
        dto.nationalId !== undefined ||
        dto.firstName !== undefined ||
        dto.lastName !== undefined ||
        dto.birthDate !== undefined)
    ) {
      throw new BadRequestException(
        "اطلاعات هویتی پس از تایید استعلام قابل تغییر نیست",
      );
    }
    try {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: dto,
        select: profileSelect,
      });
      const changed = Object.keys(dto).filter(
        (key) => dto[key as keyof UpdateProfileDto] !== undefined,
      );
      if (changed.length > 0) {
        await this.auditLog.record({
          category: AuditLogCategory.USER,
          action: "user.profile.update",
          summary: `به‌روزرسانی پروفایل کاربر (فیلدها: ${changed.join(", ")})`,
          actorId: userId,
          actorLabel:
            updated.fullName || updated.phone || updated.email || userId,
          targetType: "user",
          targetId: userId,
          metadata: { fields: changed },
        });
      }
      return updated;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new BadRequestException(
          "این شماره موبایل یا کد ملی قبلاً ثبت شده است",
        );
      }
      throw error;
    }
  }
}
