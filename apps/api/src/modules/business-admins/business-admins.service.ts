import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import type { BusinessAdminPermission } from "../../generated/prisma/client";
import { BusinessAccessService } from "../business-access/business-access.service";
import { isBusinessAdminIdentityReady } from "../business-access/business-access.helpers";
import { NotificationsService } from "../notifications/notifications.service";
import {
  InviteBusinessAdminDto,
  UpdateBusinessAdminDto,
} from "./dto/business-admin.dto";

const adminSelect = {
  id: true,
  phone: true,
  nationalId: true,
  permissions: true,
  status: true,
  verifiedAt: true,
  lastAccessAt: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      nationalId: true,
      identityVerifiedAt: true,
      avatarUrl: true,
    },
  },
} as const;

@Injectable()
export class BusinessAdminsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(userId: string, businessId: string) {
    const access = await this.access.resolve(
      userId,
      businessId,
      "ADMINS_MANAGE",
    );
    const items = await this.prisma.businessAdmin.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      select: adminSelect,
    });
    return {
      business: access.business,
      isOwner: access.isOwner,
      items,
    };
  }

  async invite(
    userId: string,
    businessId: string,
    dto: InviteBusinessAdminDto,
  ) {
    const access = await this.access.resolve(
      userId,
      businessId,
      "ADMINS_MANAGE",
    );
    const owner = await this.prisma.user.findUnique({
      where: { id: access.business.ownerId },
      select: { phone: true, nationalId: true },
    });
    if (
      owner?.phone === dto.phone ||
      owner?.nationalId === dto.nationalId
    ) {
      throw new BadRequestException(
        "مالک کسب‌وکار به‌صورت پیش‌فرض همه دسترسی‌ها را دارد",
      );
    }

    const existing = await this.prisma.businessAdmin.findFirst({
      where: {
        businessId,
        OR: [{ phone: dto.phone }, { nationalId: dto.nationalId }],
      },
      select: { id: true, phone: true, nationalId: true, status: true },
    });
    if (
      existing &&
      existing.status !== "REVOKED" &&
      (existing.phone !== dto.phone || existing.nationalId !== dto.nationalId)
    ) {
      throw new ConflictException(
        "این شماره موبایل یا کد ملی قبلاً برای ادمین دیگری ثبت شده است",
      );
    }

    const candidate = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ phone: dto.phone }, { nationalId: dto.nationalId }],
      },
      select: {
        id: true,
        phone: true,
        nationalId: true,
        identityVerifiedAt: true,
      },
    });
    if (candidate?.nationalId && candidate.nationalId !== dto.nationalId) {
      throw new BadRequestException(
        "کد ملی واردشده با حساب این شماره موبایل مطابقت ندارد",
      );
    }
    if (candidate?.phone && candidate.phone !== dto.phone) {
      const phoneOwner = await this.prisma.userPhone.findUnique({
        where: { phone: dto.phone },
        select: { userId: true },
      });
      if (phoneOwner && phoneOwner.userId !== candidate.id) {
        throw new BadRequestException(
          "این شماره موبایل متعلق به حساب دیگری است",
        );
      }
    }

    const verifiedPhones = candidate
      ? await this.prisma.userPhone.findMany({
          where: { userId: candidate.id },
          select: { phone: true },
        })
      : [];
    const phones = Array.from(
      new Set([
        ...(candidate?.phone ? [candidate.phone] : []),
        ...verifiedPhones.map((item) => item.phone),
      ]),
    );
    const ready = Boolean(
      candidate &&
        isBusinessAdminIdentityReady({
          user: candidate,
          admin: { phone: dto.phone, nationalId: dto.nationalId },
          verifiedPhones: phones,
        }),
    );
    const data = {
      phone: dto.phone,
      nationalId: dto.nationalId,
      permissions: dto.permissions,
      status: ready ? ("ACTIVE" as const) : ("PENDING" as const),
      userId: candidate?.id ?? null,
      verifiedAt: ready ? new Date() : null,
      invitedById: userId,
    };

    const result = existing
      ? await this.prisma.businessAdmin.update({
        where: { id: existing.id },
        data,
        select: adminSelect,
      })
      : await this.prisma.businessAdmin.create({
          data: { businessId, ...data },
          select: adminSelect,
        });

    if (candidate?.id) {
      await this.notifications.emit("business.admin.invited", candidate.id, {
        message: ready
          ? `شما به‌عنوان ادمین کسب‌وکار «${access.business.name}» دعوت شدید.`
          : `برای دسترسی ادمین کسب‌وکار «${access.business.name}» ابتدا احراز هویت و تطابق شماره موبایل را تکمیل کنید.`,
        link: "/business",
        businessId,
        businessName: access.business.name,
        permissions: dto.permissions,
      });
    }

    return result;
  }

  async update(
    userId: string,
    businessId: string,
    adminId: string,
    dto: UpdateBusinessAdminDto,
  ) {
    const access = await this.access.resolve(
      userId,
      businessId,
      "ADMINS_MANAGE",
    );
    const admin = await this.prisma.businessAdmin.findFirst({
      where: { id: adminId, businessId },
      select: {
        id: true,
        phone: true,
        nationalId: true,
        status: true,
        userId: true,
      },
    });
    if (!admin) {
      throw new NotFoundException("ادمین کسب‌وکار یافت نشد");
    }

    let activate = false;
    let activateUserId: string | null = null;
    if (dto.status === "ACTIVE" && admin.status !== "ACTIVE") {
      const candidate = admin.userId
        ? await this.prisma.user.findUnique({
            where: { id: admin.userId },
            select: {
              id: true,
              phone: true,
              nationalId: true,
              identityVerifiedAt: true,
            },
          })
        : await this.prisma.user.findFirst({
            where: {
              deletedAt: null,
              OR: [{ phone: admin.phone }, { nationalId: admin.nationalId }],
            },
            select: {
              id: true,
              phone: true,
              nationalId: true,
              identityVerifiedAt: true,
            },
          });
      const linkedPhones = candidate
        ? await this.prisma.userPhone.findMany({
            where: { userId: candidate.id },
            select: { phone: true },
          })
        : [];
      const phones = Array.from(
        new Set([
          ...(candidate?.phone ? [candidate.phone] : []),
          ...linkedPhones.map((item) => item.phone),
        ]),
      );
      const ready = isBusinessAdminIdentityReady({
        user: candidate,
        admin,
        verifiedPhones: phones,
      });
      if (!ready) {
        throw new BadRequestException(
          "ادمین ابتدا باید با همین موبایل و کد ملی احراز هویت را تکمیل کند",
        );
      }
      activate = true;
      activateUserId = candidate?.id ?? null;
    }

    const result = await this.prisma.businessAdmin.update({
      where: { id: admin.id },
      data: {
        ...(dto.permissions !== undefined
          ? { permissions: dto.permissions }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(activate
          ? { verifiedAt: new Date(), userId: activateUserId }
          : {}),
      },
      select: adminSelect,
    });

    if (activate && activateUserId) {
      await this.notifications.emit(
        "business.admin.activated",
        activateUserId,
        {
          message: `دسترسی ادمین شما برای کسب‌وکار «${access.business.name}» فعال شد.`,
          link: "/business",
          businessId,
          businessName: access.business.name,
        },
      );
    }

    return result;
  }

  async revoke(userId: string, businessId: string, adminId: string) {
    const updated = await this.update(userId, businessId, adminId, {
      status: "REVOKED",
    });
    if (updated.user?.id) {
      const access = await this.access.resolve(userId, businessId);
      await this.notifications.emit(
        "business.admin.revoked",
        updated.user.id,
        {
          message: `دسترسی ادمین شما برای کسب‌وکار «${access.business.name}» لغو شد.`,
          link: "/business",
          businessId,
          businessName: access.business.name,
        },
      );
    }
    return { id: adminId, status: "REVOKED" as const };
  }

  async permissionsFor(
    userId: string,
    businessId: string,
  ): Promise<BusinessAdminPermission[]> {
    const access = await this.access.resolve(userId, businessId);
    return access.permissions;
  }
}
