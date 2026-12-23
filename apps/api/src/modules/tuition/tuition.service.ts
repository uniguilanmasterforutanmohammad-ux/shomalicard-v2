import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { currentJalali } from "../../common/utils/jalali";
import { slugify } from "../../common/utils/slug.util";
import {
  MembershipStatus,
  Prisma,
  TuitionPaymentStatus,
} from "../../generated/prisma/client";
import { AuthService } from "../auth/auth.service";
import { JoinRequestDto, JoinVerifyDto } from "./dto/join.dto";
import {
  CreateManagementPackageDto,
  UpdateManagementPackageDto,
} from "./dto/management-package.dto";
import {
  CreateMemberDto,
  CreatePaymentDto,
  UpdateMemberDto,
  UpdatePaymentDto,
  UpdateTuitionSettingsDto,
  UpsertBankCardDto,
} from "./dto/tuition.dto";

const TUITION_SLUG = "tuition";

const memberSelect = {
  id: true,
  status: true,
  joinedAt: true,
  user: {
    select: { id: true, fullName: true, nationalId: true, phone: true },
  },
  tuitionPayments: {
    orderBy: [{ periodYear: "desc" }, { periodMonth: "desc" }],
    take: 1,
    select: {
      id: true,
      periodYear: true,
      periodMonth: true,
      amount: true,
      status: true,
      paidAt: true,
    },
  },
} satisfies Prisma.BusinessMemberSelect;

const paymentSelect = {
  id: true,
  periodYear: true,
  periodMonth: true,
  amount: true,
  status: true,
  method: true,
  paidAt: true,
  note: true,
  createdAt: true,
  member: {
    select: {
      id: true,
      user: {
        select: { id: true, fullName: true, nationalId: true, phone: true },
      },
    },
  },
} satisfies Prisma.TuitionPaymentSelect;

@Injectable()
export class TuitionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  // -------------------------------------------------------------------------
  // Public join flow
  // -------------------------------------------------------------------------

  async getJoinInfo(slug: string) {
    const business = await this.prisma.business.findFirst({
      where: {
        deletedAt: null,
        status: { not: "SUSPENDED" },
        OR: [{ publicCode: slug }, { slug }],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        publicCode: true,
        logoUrl: true,
        city: { select: { name: true } },
        tuitionSetting: true,
        bankCard: true,
        packageSubscriptions: {
          where: {
            status: "ACTIVE",
            package: { slug: TUITION_SLUG },
          },
          select: {
            id: true,
            expiresAt: true,
            package: { select: { name: true, description: true } },
          },
        },
      },
    });

    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    const subscription = business.packageSubscriptions[0];
    if (
      !subscription ||
      (subscription.expiresAt && subscription.expiresAt < new Date())
    ) {
      throw new BadRequestException(
        "بسته مدیریت شهریه برای این کسب‌وکار فعال نیست",
      );
    }

    return {
      business: {
        id: business.id,
        name: business.name,
        slug: business.publicCode ?? business.slug,
        logoUrl: business.logoUrl,
        city: business.city?.name ?? null,
      },
      package: subscription.package,
      setting: business.tuitionSetting,
      bankCard: this.maskCard(business.bankCard?.cardNumber),
    };
  }

  async requestJoin(slug: string, dto: JoinRequestDto, ip: string) {
    await this.getJoinInfo(slug);
    return this.auth.requestOtp(
      {
        phone: dto.phone,
        role: "USER",
        channel: dto.channel ?? "bale",
      },
      ip,
    );
  }

  async verifyJoin(slug: string, dto: JoinVerifyDto, ip: string) {
    const info = await this.getJoinInfo(slug);
    const result = await this.auth.verifyJoinOtp(
      { phone: dto.phone, code: dto.code, role: "USER" },
      ip,
      {
        nationalId: dto.nationalId,
        fullName: dto.fullName,
        phone: dto.phone,
      },
    );

    const member = await this.addMemberInternal(info.business.id, result.user.id);

    return {
      user: result.user,
      tokens: result.tokens,
      business: info.business,
      membership: { id: member.id, status: member.status },
    };
  }

  // -------------------------------------------------------------------------
  // Business packages
  // -------------------------------------------------------------------------

  async listPackages(ownerId: string, businessId: string) {
    await this.assertOwnership(ownerId, businessId);
    const [packages, subscriptions] = await Promise.all([
      this.prisma.managementPackage.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      this.prisma.businessPackageSubscription.findMany({
        where: { businessId },
      }),
    ]);
    const byPackage = new Map(subscriptions.map((sub) => [sub.packageId, sub]));
    return packages.map((pkg) => {
      const sub = byPackage.get(pkg.id);
      const active =
        sub?.status === "ACTIVE" &&
        (!sub.expiresAt || sub.expiresAt > new Date());
      return {
        ...pkg,
        subscription: sub
          ? {
              id: sub.id,
              status: sub.status,
              startedAt: sub.startedAt,
              expiresAt: sub.expiresAt,
              active,
            }
          : null,
        active,
      };
    });
  }

  async activatePackage(ownerId: string, businessId: string, slug: string) {
    await this.assertOwnership(ownerId, businessId);
    const pkg = await this.prisma.managementPackage.findFirst({
      where: { slug, isActive: true },
    });
    if (!pkg) {
      throw new NotFoundException("بسته مدیریت یافت نشد");
    }

    const expiresAt = new Date(
      Date.now() + pkg.durationDays * 24 * 60 * 60 * 1000,
    );
    const subscription = await this.prisma.businessPackageSubscription.upsert({
      where: {
        businessId_packageId: { businessId, packageId: pkg.id },
      },
      update: { status: "ACTIVE", startedAt: new Date(), expiresAt },
      create: {
        businessId,
        packageId: pkg.id,
        status: "ACTIVE",
        expiresAt,
      },
    });

    if (slug === TUITION_SLUG) {
      await this.prisma.tuitionSetting.upsert({
        where: { businessId },
        update: {},
        create: { businessId },
      });
    }

    return { package: pkg, subscription };
  }

  // -------------------------------------------------------------------------
  // Admin management packages
  // -------------------------------------------------------------------------

  async adminListPackages() {
    const packages = await this.prisma.managementPackage.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { subscriptions: true } } },
    });
    return packages.map(({ _count, ...pkg }) => ({
      ...pkg,
      subscriptionCount: _count.subscriptions,
    }));
  }

  async adminCreatePackage(dto: CreateManagementPackageDto) {
    const slug = dto.slug?.trim() || slugify(dto.name);
    const existing = await this.prisma.managementPackage.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException("این نامک قبلاً استفاده شده است");
    }
    return this.prisma.managementPackage.create({
      data: {
        slug,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        price: dto.price,
        durationDays: dto.durationDays,
        features: dto.features?.length ? dto.features : Prisma.JsonNull,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async adminUpdatePackage(id: string, dto: UpdateManagementPackageDto) {
    const pkg = await this.prisma.managementPackage.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!pkg) {
      throw new NotFoundException("بسته یافت نشد");
    }
    if (dto.slug && dto.slug.trim() !== pkg.slug) {
      const slug = dto.slug.trim();
      const clash = await this.prisma.managementPackage.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (clash) {
        throw new ConflictException("این نامک قبلاً استفاده شده است");
      }
    }
    return this.prisma.managementPackage.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        slug: dto.slug?.trim(),
        description:
          dto.description === undefined
            ? undefined
            : dto.description.trim() || null,
        price: dto.price,
        durationDays: dto.durationDays,
        features:
          dto.features === undefined
            ? undefined
            : dto.features.length
              ? dto.features
              : Prisma.JsonNull,
        isActive: dto.isActive,
        sortOrder: dto.sortOrder,
      },
    });
  }

  async adminRemovePackage(id: string) {
    const pkg = await this.prisma.managementPackage.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!pkg) {
      throw new NotFoundException("بسته یافت نشد");
    }
    const subscriptions = await this.prisma.businessPackageSubscription.count({
      where: { packageId: id },
    });
    if (subscriptions > 0) {
      throw new ConflictException(
        "این بسته دارای اشتراک است و قابل حذف نیست؛ آن را غیرفعال کنید",
      );
    }
    await this.prisma.managementPackage.delete({ where: { id } });
    return { id };
  }

  adminListSubscriptions() {
    return this.prisma.businessPackageSubscription.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        status: true,
        startedAt: true,
        expiresAt: true,
        createdAt: true,
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            owner: { select: { id: true, fullName: true, phone: true } },
          },
        },
        package: {
          select: {
            id: true,
            slug: true,
            name: true,
            price: true,
            durationDays: true,
          },
        },
      },
    });
  }

  // -------------------------------------------------------------------------
  // Business tuition management
  // -------------------------------------------------------------------------

  async getOverview(ownerId: string, businessId: string) {
    await this.assertOwnership(ownerId, businessId);
    await this.assertTuitionActive(businessId);

    const { year, month } = currentJalali();
    const [members, current, recent] = await Promise.all([
      this.prisma.businessMember.count({
        where: { businessId, status: "ACTIVE" },
      }),
      this.prisma.tuitionPayment.groupBy({
        by: ["status"],
        where: { businessId, periodYear: year, periodMonth: month },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.tuitionPayment.findMany({
        where: { businessId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: paymentSelect,
      }),
    ]);

    const sumFor = (status: TuitionPaymentStatus) =>
      current.find((row) => row.status === status)?._sum.amount ?? 0;
    const countFor = (status: TuitionPaymentStatus) =>
      current.find((row) => row.status === status)?._count._all ?? 0;

    return {
      period: { year, month },
      members,
      paidAmount: sumFor(TuitionPaymentStatus.PAID),
      pendingAmount: sumFor(TuitionPaymentStatus.PENDING),
      paidCount: countFor(TuitionPaymentStatus.PAID),
      pendingCount: countFor(TuitionPaymentStatus.PENDING),
      recentPayments: recent,
    };
  }

  async getSettings(ownerId: string, businessId: string) {
    await this.assertOwnership(ownerId, businessId);
    return this.prisma.tuitionSetting.upsert({
      where: { businessId },
      update: {},
      create: { businessId },
    });
  }

  async updateSettings(
    ownerId: string,
    businessId: string,
    dto: UpdateTuitionSettingsDto,
  ) {
    await this.assertOwnership(ownerId, businessId);
    return this.prisma.tuitionSetting.upsert({
      where: { businessId },
      update: {
        monthlyAmount: dto.monthlyAmount,
        dueDay: dto.dueDay,
        description:
          dto.description === undefined
            ? undefined
            : dto.description.trim() || null,
      },
      create: {
        businessId,
        monthlyAmount: dto.monthlyAmount ?? 0,
        dueDay: dto.dueDay ?? 1,
        description: dto.description?.trim() || null,
      },
    });
  }

  async getBankCard(ownerId: string, businessId: string) {
    await this.assertOwnership(ownerId, businessId);
    const card = await this.prisma.businessBankCard.findUnique({
      where: { businessId },
    });
    return card
      ? { ...card, cardNumber: this.maskCard(card.cardNumber) }
      : null;
  }

  async upsertBankCard(
    ownerId: string,
    businessId: string,
    dto: UpsertBankCardDto,
  ) {
    await this.assertOwnership(ownerId, businessId);
    const card = await this.prisma.businessBankCard.upsert({
      where: { businessId },
      update: {
        bankName: dto.bankName,
        cardNumber: dto.cardNumber,
        accountHolder: dto.accountHolder,
        iban: dto.iban || null,
        isActive: true,
      },
      create: {
        businessId,
        bankName: dto.bankName,
        cardNumber: dto.cardNumber,
        accountHolder: dto.accountHolder,
        iban: dto.iban || null,
      },
    });
    return { ...card, cardNumber: this.maskCard(card.cardNumber) };
  }

  async listMembers(ownerId: string, businessId: string) {
    await this.assertOwnership(ownerId, businessId);
    return this.prisma.businessMember.findMany({
      where: { businessId },
      orderBy: { joinedAt: "desc" },
      select: memberSelect,
    });
  }

  async createMember(
    ownerId: string,
    businessId: string,
    dto: CreateMemberDto,
  ) {
    await this.assertOwnership(ownerId, businessId);
    await this.assertTuitionActive(businessId);

    const user = await this.resolveMemberUser(dto);
    const member = await this.prisma.businessMember.upsert({
      where: { businessId_userId: { businessId, userId: user.id } },
      update: { status: "ACTIVE" },
      create: { businessId, userId: user.id },
      select: memberSelect,
    });
    return member;
  }

  async updateMember(
    ownerId: string,
    businessId: string,
    memberId: string,
    dto: UpdateMemberDto,
  ) {
    await this.assertOwnership(ownerId, businessId);
    await this.assertMember(businessId, memberId);
    return this.prisma.businessMember.update({
      where: { id: memberId },
      data: {
        status: dto.status as MembershipStatus | undefined,
      },
      select: memberSelect,
    });
  }

  async removeMember(ownerId: string, businessId: string, memberId: string) {
    await this.assertOwnership(ownerId, businessId);
    await this.assertMember(businessId, memberId);
    await this.prisma.businessMember.update({
      where: { id: memberId },
      data: { status: "INACTIVE" },
    });
    return { id: memberId };
  }

  async listPayments(
    ownerId: string,
    businessId: string,
    query: { memberId?: string; year?: number; month?: number; status?: string },
  ) {
    await this.assertOwnership(ownerId, businessId);
    const where: Prisma.TuitionPaymentWhereInput = { businessId };
    if (query.memberId) where.memberId = query.memberId;
    if (query.year) where.periodYear = query.year;
    if (query.month) where.periodMonth = query.month;
    if (
      query.status &&
      ["PENDING", "PAID", "CANCELED"].includes(query.status)
    ) {
      where.status = query.status as TuitionPaymentStatus;
    }
    return this.prisma.tuitionPayment.findMany({
      where,
      orderBy: [
        { periodYear: "desc" },
        { periodMonth: "desc" },
        { createdAt: "desc" },
      ],
      take: 200,
      select: paymentSelect,
    });
  }

  async createPayment(
    ownerId: string,
    businessId: string,
    dto: CreatePaymentDto,
  ) {
    await this.assertOwnership(ownerId, businessId);
    await this.assertTuitionActive(businessId);
    await this.assertMember(businessId, dto.memberId);

    const status = (dto.status ?? "PENDING") as TuitionPaymentStatus;
    try {
      return await this.prisma.tuitionPayment.create({
        data: {
          businessId,
          memberId: dto.memberId,
          periodYear: dto.periodYear,
          periodMonth: dto.periodMonth,
          amount: dto.amount,
          status,
          method: dto.method ?? null,
          paidAt:
            status === "PAID"
              ? dto.paidAt
                ? new Date(dto.paidAt)
                : new Date()
              : null,
          note: dto.note?.trim() || null,
        },
        select: paymentSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "برای این عضو در این ماه قبلاً پرداخت ثبت شده است",
        );
      }
      throw error;
    }
  }

  async updatePayment(
    ownerId: string,
    businessId: string,
    paymentId: string,
    dto: UpdatePaymentDto,
  ) {
    await this.assertOwnership(ownerId, businessId);
    const payment = await this.prisma.tuitionPayment.findFirst({
      where: { id: paymentId, businessId },
      select: { id: true, paidAt: true },
    });
    if (!payment) {
      throw new NotFoundException("پرداخت یافت نشد");
    }

    const status = dto.status as TuitionPaymentStatus | undefined;
    return this.prisma.tuitionPayment.update({
      where: { id: paymentId },
      data: {
        amount: dto.amount,
        status,
        method: dto.method,
        paidAt:
          dto.paidAt !== undefined
            ? dto.paidAt
              ? new Date(dto.paidAt)
              : null
            : status === "PAID" && !payment.paidAt
              ? new Date()
              : undefined,
        note:
          dto.note === undefined ? undefined : dto.note.trim() || null,
      },
      select: paymentSelect,
    });
  }

  // -------------------------------------------------------------------------
  // Member (end-user) views
  // -------------------------------------------------------------------------

  async listMyBusinesses(userId: string) {
    const memberships = await this.prisma.businessMember.findMany({
      where: { userId, status: "ACTIVE", business: { deletedAt: null } },
      orderBy: { joinedAt: "desc" },
      select: {
        id: true,
        status: true,
        joinedAt: true,
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            city: { select: { name: true } },
            tuitionSetting: true,
            packageSubscriptions: {
              where: { status: "ACTIVE", package: { slug: TUITION_SLUG } },
              select: { id: true, expiresAt: true },
            },
          },
        },
        tuitionPayments: {
          orderBy: [
            { periodYear: "desc" },
            { periodMonth: "desc" },
          ],
          take: 1,
          select: {
            id: true,
            periodYear: true,
            periodMonth: true,
            amount: true,
            status: true,
            paidAt: true,
          },
        },
      },
    });

    return memberships.map((membership) => ({
      membership: {
        id: membership.id,
        status: membership.status,
        joinedAt: membership.joinedAt,
      },
      business: {
        id: membership.business.id,
        name: membership.business.name,
        slug: membership.business.slug,
        logoUrl: membership.business.logoUrl,
        city: membership.business.city?.name ?? null,
      },
      setting: membership.business.tuitionSetting,
      tuitionActive: membership.business.packageSubscriptions.length > 0,
      lastPayment: membership.tuitionPayments[0] ?? null,
    }));
  }

  async getMyBusiness(userId: string, businessId: string) {
    const membership = await this.prisma.businessMember.findFirst({
      where: { userId, businessId, business: { deletedAt: null } },
      select: {
        id: true,
        status: true,
        joinedAt: true,
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            phone: true,
            address: true,
            city: { select: { name: true } },
            tuitionSetting: true,
            bankCard: true,
            packageSubscriptions: {
              where: { status: "ACTIVE", package: { slug: TUITION_SLUG } },
              select: { id: true, expiresAt: true },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new NotFoundException("عضویت شما در این کسب‌وکار یافت نشد");
    }

    const payments = await this.prisma.tuitionPayment.findMany({
      where: { memberId: membership.id },
      orderBy: [
        { periodYear: "desc" },
        { periodMonth: "desc" },
        { createdAt: "desc" },
      ],
      take: 100,
      select: {
        id: true,
        periodYear: true,
        periodMonth: true,
        amount: true,
        status: true,
        method: true,
        paidAt: true,
        note: true,
        createdAt: true,
      },
    });

    return {
      membership: {
        id: membership.id,
        status: membership.status,
        joinedAt: membership.joinedAt,
      },
      business: {
        id: membership.business.id,
        name: membership.business.name,
        slug: membership.business.slug,
        logoUrl: membership.business.logoUrl,
        phone: membership.business.phone,
        address: membership.business.address,
        city: membership.business.city?.name ?? null,
      },
      setting: membership.business.tuitionSetting,
      bankCard: membership.business.bankCard
        ? {
            bankName: membership.business.bankCard.bankName,
            accountHolder: membership.business.bankCard.accountHolder,
            cardNumber: this.maskCard(
              membership.business.bankCard.cardNumber,
            ),
            iban: membership.business.bankCard.iban,
          }
        : null,
      tuitionActive: membership.business.packageSubscriptions.length > 0,
      payments,
    };
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private async addMemberInternal(businessId: string, userId: string) {
    return this.prisma.businessMember.upsert({
      where: { businessId_userId: { businessId, userId } },
      update: { status: "ACTIVE" },
      create: { businessId, userId },
      select: { id: true, status: true },
    });
  }

  private async resolveMemberUser(dto: CreateMemberDto) {
    const byNationalId = await this.prisma.user.findFirst({
      where: { nationalId: dto.nationalId, deletedAt: null },
    });
    if (byNationalId) {
      if (byNationalId.status === "SUSPENDED") {
        throw new BadRequestException("حساب این کد ملی مسدود است");
      }
      return byNationalId;
    }

    const byPhone = await this.prisma.user.findFirst({
      where: { phone: dto.phone, deletedAt: null },
    });
    if (byPhone) {
      if (byPhone.nationalId && byPhone.nationalId !== dto.nationalId) {
        throw new ConflictException(
          "این شماره موبایل با کد ملی دیگری ثبت شده است",
        );
      }
      return this.prisma.user.update({
        where: { id: byPhone.id },
        data: { nationalId: dto.nationalId },
      });
    }

    try {
      return await this.prisma.user.create({
        data: {
          nationalId: dto.nationalId,
          phone: dto.phone,
          fullName: dto.fullName,
          role: "USER",
          status: "ACTIVE",
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "کد ملی یا شماره موبایل قبلاً ثبت شده است",
        );
      }
      throw error;
    }
  }

  private async assertOwnership(ownerId: string, businessId: string) {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: { ownerId: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    if (business.ownerId !== ownerId) {
      throw new ForbiddenException("دسترسی به این کسب‌وکار مجاز نیست");
    }
  }

  private async assertTuitionActive(businessId: string) {
    const subscription = await this.prisma.businessPackageSubscription.findFirst(
      {
        where: {
          businessId,
          status: "ACTIVE",
          package: { slug: TUITION_SLUG },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: { id: true },
      },
    );
    if (!subscription) {
      throw new ForbiddenException(
        "بسته مدیریت شهریه برای این کسب‌وکار فعال نیست",
      );
    }
  }

  private async assertMember(businessId: string, memberId: string) {
    const member = await this.prisma.businessMember.findFirst({
      where: { id: memberId, businessId },
      select: { id: true },
    });
    if (!member) {
      throw new NotFoundException("عضو یافت نشد");
    }
  }

  private maskCard(cardNumber?: string | null): string | null {
    if (!cardNumber) {
      return null;
    }
    const digits = cardNumber.replace(/\D/g, "");
    return `**** **** **** ${digits.slice(-4)}`;
  }
}
