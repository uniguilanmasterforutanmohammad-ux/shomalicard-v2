import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import type { BusinessAdminPermission } from "../../generated/prisma/client";
import {
  ALL_BUSINESS_ADMIN_PERMISSIONS,
  hasBusinessPermission,
} from "./business-access.helpers";

export interface BusinessAccessContext {
  business: {
    id: string;
    ownerId: string;
    name: string;
    slug: string;
    publicCode: string | null;
  };
  isOwner: boolean;
  permissions: BusinessAdminPermission[];
  adminId: string | null;
}

@Injectable()
export class BusinessAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(
    userId: string,
    businessId: string,
    permission?: BusinessAdminPermission,
  ): Promise<BusinessAccessContext> {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: {
        id: true,
        ownerId: true,
        name: true,
        slug: true,
        publicCode: true,
      },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }

    if (business.ownerId === userId) {
      return {
        business,
        isOwner: true,
        permissions: ALL_BUSINESS_ADMIN_PERMISSIONS,
        adminId: null,
      };
    }

    const admin = await this.prisma.businessAdmin.findFirst({
      where: {
        businessId,
        userId,
        status: "ACTIVE",
      },
      select: {
        id: true,
        phone: true,
        nationalId: true,
        permissions: true,
        lastAccessAt: true,
        user: {
          select: {
            phone: true,
            nationalId: true,
            identityVerifiedAt: true,
          },
        },
      },
    });
    if (!admin) {
      throw new ForbiddenException("دسترسی به این کسب‌وکار مجاز نیست");
    }

    const phoneLink = await this.prisma.userPhone.findUnique({
      where: { phone: admin.phone },
      select: { userId: true },
    });
    if (
      !admin.user?.identityVerifiedAt ||
      admin.user.nationalId !== admin.nationalId ||
      (admin.user.phone !== admin.phone && phoneLink?.userId !== userId)
    ) {
      throw new ForbiddenException(
        "ابتدا احراز هویت و تطابق شماره موبایل ادمین را تکمیل کنید",
      );
    }

    if (permission && !hasBusinessPermission(admin.permissions, permission)) {
      throw new ForbiddenException("دسترسی لازم برای این بخش به شما داده نشده است");
    }

    const now = new Date();
    if (
      !admin.lastAccessAt ||
      now.getTime() - admin.lastAccessAt.getTime() > 5 * 60 * 1000
    ) {
      await this.prisma.businessAdmin
        .update({
          where: { id: admin.id },
          data: { lastAccessAt: now },
        })
        .catch(() => undefined);
    }

    return {
      business,
      isOwner: false,
      permissions: admin.permissions,
      adminId: admin.id,
    };
  }

  async assertOwner(
    userId: string,
    businessId: string,
  ): Promise<BusinessAccessContext> {
    const access = await this.resolve(userId, businessId);
    if (!access.isOwner) {
      throw new ForbiddenException("این عملیات فقط توسط مالک کسب‌وکار مجاز است");
    }
    return access;
  }

  async resolveAny(
    userId: string,
    businessId: string,
    permissions: BusinessAdminPermission[],
  ): Promise<BusinessAccessContext> {
    const access = await this.resolve(userId, businessId);
    if (
      !access.isOwner &&
      !permissions.some((permission) =>
        hasBusinessPermission(access.permissions, permission),
      )
    ) {
      throw new ForbiddenException(
        "دسترسی لازم برای این بخش به شما داده نشده است",
      );
    }
    return access;
  }

  /**
   * Activates pending delegated-admin invitations once the invited person has
   * completed identity verification and linked the invited phone to the same
   * national-ID account.
   */
  async activatePendingForUser(userId: string): Promise<{
    count: number;
    activated: Array<{ businessId: string; businessName: string }>;
  }> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        phone: true,
        nationalId: true,
        identityVerifiedAt: true,
      },
    });
    if (!user?.identityVerifiedAt || !user.nationalId) {
      return { count: 0, activated: [] };
    }

    const linkedPhones = await this.prisma.userPhone.findMany({
      where: { userId },
      select: { phone: true },
    });
    const phones = Array.from(
      new Set([
        ...(user.phone ? [user.phone] : []),
        ...linkedPhones.map((item) => item.phone),
      ]),
    );
    if (phones.length === 0) {
      return { count: 0, activated: [] };
    }

    const pending = await this.prisma.businessAdmin.findMany({
      where: {
        status: "PENDING",
        nationalId: user.nationalId,
        phone: { in: phones },
      },
      select: {
        id: true,
        businessId: true,
        business: { select: { name: true } },
      },
    });
    if (pending.length === 0) {
      return { count: 0, activated: [] };
    }

    const result = await this.prisma.businessAdmin.updateMany({
      where: {
        id: { in: pending.map((item) => item.id) },
        status: "PENDING",
      },
      data: {
        status: "ACTIVE",
        userId,
        verifiedAt: new Date(),
      },
    });
    return {
      count: result.count,
      activated: pending.map((item) => ({
        businessId: item.businessId,
        businessName: item.business.name,
      })),
    };
  }
}
