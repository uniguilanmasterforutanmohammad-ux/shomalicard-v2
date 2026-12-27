import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { SessionStore } from "../../common/auth/session.store";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  AuditLogCategory,
  BusinessReportStatus,
  BusinessStatus,
  Prisma,
} from "../../generated/prisma/client";
import { AuditLogService } from "../audit-log/audit-log.service";
import { BannerAdsService } from "../banner-ads/banner-ads.service";
import { BusinessesService } from "../businesses/businesses.service";
import {
  type BusinessStatusInput,
  UpdateBusinessStatusDto,
} from "../businesses/dto/admin-business.dto";
import { UpdateBusinessDto } from "../businesses/dto/update-business.dto";
import { CategoriesService } from "../categories/categories.service";
import { CitiesService } from "../cities/cities.service";
import { CreateCategoryDto, UpdateCategoryDto } from "../categories/dto/category.dto";
import { CreateCityDto, UpdateCityDto } from "../cities/dto/city.dto";
import { parsePostImages } from "../posts/posts.helpers";
import { PostsService } from "../posts/posts.service";
import { ReviewsService } from "../reviews/reviews.service";
import {
  DEFAULT_BANNER_REJECTION,
  DEFAULT_BUSINESS_REJECTION,
  mergeApprovalItems,
  normalizeApprovalType,
  normalizeRejectionReason,
} from "./approvals";
import { QueryAdminUsersDto } from "./dto/query-admin-users.dto";
import {
  BUSINESS_REPORT_STATUSES,
  type BusinessReportStatusInput,
  UpdateBusinessReportDto,
} from "./dto/update-business-report.dto";
import { UpdateApprovalDto } from "./dto/update-approval.dto";
import { UpdateUserStatusDto } from "./dto/update-user-status.dto";
import { purgeUser } from "../users/user-purge.helper";

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionStore,
    private readonly businesses: BusinessesService,
    private readonly categories: CategoriesService,
    private readonly cities: CitiesService,
    private readonly banners: BannerAdsService,
    private readonly reviews: ReviewsService,
    private readonly posts: PostsService,
    private readonly auditLog: AuditLogService,
  ) {}

  async getStats() {
    const [users, businesses, pendingBusinesses, pendingPosts, openReports] =
      await this.prisma.$transaction([
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.business.count({
          where: { deletedAt: null, status: BusinessStatus.ACTIVE },
        }),
        this.prisma.business.count({
          where: { deletedAt: null, status: BusinessStatus.PENDING },
        }),
        this.prisma.businessPost.count({
          where: { deletedAt: null, status: "PENDING" },
        }),
        this.prisma.businessReport.count({
          where: { status: BusinessReportStatus.OPEN },
        }),
      ]);

    return { users, businesses, pendingBusinesses, pendingPosts, openReports };
  }

  async listApprovals(query: {
    type?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 20));
    const type = normalizeApprovalType(query.type);
    const take = page * pageSize;

    const wantBusiness = !type || type === "business";
    const wantReport = !type || type === "report";
    const wantBanner = !type || type === "banner";
    const wantReview = !type || type === "review";
    const wantPost = !type || type === "post";

    const [
      businesses,
      reports,
      banners,
      reviews,
      posts,
      businessCount,
      reportCount,
      bannerCount,
      reviewCount,
      postCount,
    ] = await Promise.all([
      wantBusiness
        ? this.prisma.business.findMany({
            where: { deletedAt: null, status: BusinessStatus.PENDING },
            orderBy: { createdAt: "desc" },
            take,
            select: {
              id: true,
              slug: true,
              publicCode: true,
              name: true,
              managerName: true,
              description: true,
              logoUrl: true,
              coverUrl: true,
              phone: true,
              phones: true,
              address: true,
              status: true,
              isVerified: true,
              licenseVerifiedAt: true,
              socialLinks: true,
              createdAt: true,
              city: { select: { id: true, name: true, slug: true } },
              category: {
                select: { id: true, name: true, slug: true, icon: true },
              },
              owner: { select: { id: true, fullName: true, phone: true } },
            },
          })
        : Promise.resolve([]),
      wantReport
        ? this.prisma.businessReport.findMany({
            where: { status: BusinessReportStatus.OPEN },
            orderBy: { createdAt: "desc" },
            take,
            select: {
              id: true,
              reason: true,
              details: true,
              status: true,
              createdAt: true,
              business: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  publicCode: true,
                  logoUrl: true,
                },
              },
              user: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  email: true,
                },
              },
            },
          })
        : Promise.resolve([]),
      wantBanner
        ? this.prisma.bannerAd.findMany({
            where: { status: "PENDING_REVIEW" },
            orderBy: { createdAt: "desc" },
            take,
            select: {
              id: true,
              title: true,
              topic: true,
              slogan: true,
              ctaLabel: true,
              targetUrl: true,
              html: true,
              primaryColor: true,
              secondaryColor: true,
              status: true,
              price: true,
              durationDays: true,
              paymentMethod: true,
              createdAt: true,
              city: { select: { id: true, name: true, slug: true } },
              category: { select: { id: true, name: true, slug: true } },
              user: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  email: true,
                },
              },
              business: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  publicCode: true,
                  owner: {
                    select: { id: true, fullName: true, phone: true },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
      wantReview
        ? this.prisma.review.findMany({
            where: { status: "PENDING" },
            orderBy: { createdAt: "desc" },
            take,
            select: {
              id: true,
              rating: true,
              comment: true,
              status: true,
              createdAt: true,
              user: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  avatarUrl: true,
                },
              },
              business: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  publicCode: true,
                  logoUrl: true,
                },
              },
            },
          })
        : Promise.resolve([]),
      wantPost
        ? this.prisma.businessPost.findMany({
            where: { status: "PENDING", deletedAt: null },
            orderBy: { createdAt: "desc" },
            take,
            select: {
              id: true,
              content: true,
              images: true,
              status: true,
              createdAt: true,
              business: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  publicCode: true,
                  logoUrl: true,
                },
              },
              createdBy: {
                select: {
                  id: true,
                  fullName: true,
                  phone: true,
                  avatarUrl: true,
                },
              },
            },
          })
        : Promise.resolve([]),
      this.prisma.business.count({
        where: { deletedAt: null, status: BusinessStatus.PENDING },
      }),
      this.prisma.businessReport.count({
        where: { status: BusinessReportStatus.OPEN },
      }),
      this.prisma.bannerAd.count({ where: { status: "PENDING_REVIEW" } }),
      this.prisma.review.count({ where: { status: "PENDING" } }),
      this.prisma.businessPost.count({
        where: { status: "PENDING", deletedAt: null },
      }),
    ]);

    type ApprovalItem =
      | ((typeof businesses)[number] & { type: "business" })
      | ((typeof reports)[number] & { type: "report" })
      | ((typeof banners)[number] & { type: "banner" })
      | ((typeof reviews)[number] & { type: "review" })
      | (Omit<(typeof posts)[number], "images"> & {
          images: string[];
          type: "post";
        });

    const items = mergeApprovalItems<ApprovalItem>([
      businesses.map((item) => ({ ...item, type: "business" as const })),
      reports.map((item) => ({ ...item, type: "report" as const })),
      banners.map((item) => ({ ...item, type: "banner" as const })),
      reviews.map((item) => ({ ...item, type: "review" as const })),
      posts.map((item) => ({
        ...item,
        images: parsePostImages(item.images),
        type: "post" as const,
      })),
    ]);

    const counts = {
      all: businessCount + reportCount + bannerCount + reviewCount + postCount,
      business: businessCount,
      report: reportCount,
      banner: bannerCount,
      review: reviewCount,
      post: postCount,
    };
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: type ? counts[type] : counts.all,
      page,
      pageSize,
      counts,
    };
  }

  async updateApproval(
    type: string,
    id: string,
    adminId: string,
    dto: UpdateApprovalDto,
  ) {
    const approvalType = normalizeApprovalType(type);
    if (!approvalType) {
      throw new BadRequestException("نوع مورد نامعتبر است");
    }
    const reason = dto.reason?.trim();
    switch (approvalType) {
      case "business":
        return this.businesses.adminSetStatus(
          id,
          dto.action === "approve"
            ? { status: "ACTIVE" }
            : {
                status: "REJECTED",
                rejectionReason: normalizeRejectionReason(
                  reason,
                  DEFAULT_BUSINESS_REJECTION,
                ),
              },
        );
      case "report":
        return this.updateReportStatus(id, {
          status: dto.action === "approve" ? "RESOLVED" : "DISMISSED",
        });
      case "banner":
        return dto.action === "approve"
          ? this.banners.approve(id, { durationDays: dto.durationDays })
          : this.banners.reject(id, {
              reason: normalizeRejectionReason(
                reason,
                DEFAULT_BANNER_REJECTION,
              ),
            });
      case "review":
        return this.reviews.adminSetStatus(
          id,
          dto.action === "approve" ? "APPROVED" : "REJECTED",
          reason,
        );
      case "post":
        return this.posts.adminReview(id, adminId, {
          action: dto.action,
          reason: dto.reason,
        });
    }
  }

  async listUsers(query: QueryAdminUsersDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.UserWhereInput = { deletedAt: null };
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        { phone: { contains: query.search } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async getUserDetail(id: string) {
    const userSelect = {
      id: true,
      email: true,
      phone: true,
      fullName: true,
      firstName: true,
      lastName: true,
      nationalId: true,
      birthDate: true,
      identityVerifiedAt: true,
      licenseVerifiedAt: true,
      licenseTrackingCode: true,
      avatarUrl: true,
      role: true,
      status: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          businesses: true,
          memberships: true,
          sentMessages: true,
          receivedMessages: true,
          inquiryOrders: true,
          inquiryRequests: true,
          verifiedContacts: true,
          verifiedBankAccounts: true,
          phones: true,
          notifications: true,
          outboundMessages: true,
          businessReports: true,
          businessPosts: true,
          reviewedBusinessPosts: true,
          businessPostComments: true,
          businessPostLikes: true,
          businessPostShares: true,
          businessPostBookmarks: true,
          businessFollows: true,
          delegatedAdmins: true,
          invitedBusinessAdmins: true,
        },
      },
    } as const;

    let record = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: userSelect,
    });
    if (!record) {
      // Allow links that point at a business membership instead of a user id.
      const member = await this.prisma.businessMember.findUnique({
        where: { id },
        select: { userId: true },
      });
      if (member) {
        record = await this.prisma.user.findFirst({
          where: { id: member.userId, deletedAt: null },
          select: userSelect,
        });
      }
    }
    if (!record) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    const { _count, ...user } = record;

    const userId = user.id;
    const [
      businesses,
      memberships,
      storeSubscriptions,
      payments,
      sentMessages,
      receivedMessages,
      verifiedContacts,
      verifiedBankAccounts,
      phones,
      inquiryOrders,
      inquiryRequests,
      notifications,
      outboundMessages,
      wallet,
      walletTransactions,
      reports,
    ] = await this.prisma.$transaction([
      this.prisma.business.findMany({
        where: { ownerId: userId, deletedAt: null },
        select: {
          id: true,
          slug: true,
          name: true,
          managerName: true,
          status: true,
          isVerified: true,
          createdAt: true,
          category: { select: { name: true, slug: true } },
          city: { select: { name: true, slug: true } },
          packageSubscriptions: {
            select: {
              id: true,
              status: true,
              startedAt: true,
              expiresAt: true,
              package: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  price: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.businessMember.findMany({
        where: { userId, business: { deletedAt: null } },
        select: {
          id: true,
          status: true,
          joinedAt: true,
          business: {
            select: {
              id: true,
              name: true,
              slug: true,
              packageSubscriptions: {
                select: {
                  id: true,
                  status: true,
                  startedAt: true,
                  expiresAt: true,
                  package: {
                    select: {
                      id: true,
                      name: true,
                      slug: true,
                      price: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { joinedAt: "desc" },
      }),
      this.prisma.storeSubscription.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          startedAt: true,
          expiresAt: true,
          business: { select: { id: true, name: true, slug: true } },
          package: {
            select: {
              id: true,
              name: true,
              slug: true,
              price: true,
              durationDays: true,
            },
          },
        },
      }),
      this.prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          kind: true,
          packageName: true,
          packageSlug: true,
          amount: true,
          status: true,
          invoiceNumber: true,
          reference: true,
          paidAt: true,
          createdAt: true,
          business: { select: { id: true, name: true } },
        },
      }),
      this.prisma.message.findMany({
        where: { senderId: userId },
        select: {
          id: true,
          body: true,
          createdAt: true,
          readAt: true,
          receiver: { select: { id: true, fullName: true, phone: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      this.prisma.message.findMany({
        where: { receiverId: userId },
        select: {
          id: true,
          body: true,
          createdAt: true,
          readAt: true,
          sender: { select: { id: true, fullName: true, phone: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      this.prisma.verifiedContact.findMany({
        where: { userId },
        orderBy: { verifiedAt: "desc" },
        select: {
          id: true,
          phone: true,
          nationalId: true,
          verifiedAt: true,
        },
      }),
      this.prisma.verifiedBankAccount.findMany({
        where: { userId },
        orderBy: { verifiedAt: "desc" },
        select: {
          id: true,
          cardNumber: true,
          iban: true,
          bankName: true,
          accountHolder: true,
          nationalId: true,
          verifiedAt: true,
        },
      }),
      this.prisma.userPhone.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          phone: true,
          isPrimary: true,
          createdAt: true,
        },
      }),
      this.prisma.inquiryOrder.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          amount: true,
          status: true,
          gateway: true,
          reference: true,
          invoiceNumber: true,
          paidAt: true,
          createdAt: true,
          requests: {
            select: {
              id: true,
              type: true,
              serviceSlug: true,
              status: true,
              price: true,
              input: true,
              message: true,
              executedAt: true,
            },
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      this.prisma.inquiryRequest.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          type: true,
          serviceSlug: true,
          status: true,
          price: true,
          nationalId: true,
          input: true,
          message: true,
          errorCode: true,
          executedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.prisma.outboundMessage.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.prisma.wallet.findUnique({
        where: { userId },
        select: {
          id: true,
          userId: true,
          balance: true,
          currency: true,
          isActive: true,
          version: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.walletTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      this.prisma.businessReport.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          reason: true,
          details: true,
          status: true,
          createdAt: true,
          resolvedAt: true,
          business: {
            select: {
              id: true,
              name: true,
              slug: true,
              publicCode: true,
              logoUrl: true,
            },
          },
        },
      }),
    ]);

    return {
      user,
      counts: {
        businesses: _count.businesses,
        memberships: _count.memberships,
        sentMessages: _count.sentMessages,
        receivedMessages: _count.receivedMessages,
        inquiryOrders: _count.inquiryOrders,
        inquiryRequests: _count.inquiryRequests,
        verifiedContacts: _count.verifiedContacts,
        verifiedBankAccounts: _count.verifiedBankAccounts,
        phones: _count.phones,
        notifications: _count.notifications,
        outboundMessages: _count.outboundMessages,
        reports: _count.businessReports,
        posts: _count.businessPosts,
        reviewedPosts: _count.reviewedBusinessPosts,
        postComments: _count.businessPostComments,
        postLikes: _count.businessPostLikes,
        postShares: _count.businessPostShares,
        postBookmarks: _count.businessPostBookmarks,
        follows: _count.businessFollows,
        delegatedAdmins: _count.delegatedAdmins,
        invitedBusinessAdmins: _count.invitedBusinessAdmins,
      },
      businesses,
      memberships,
      storeSubscriptions,
      payments,
      messages: { sent: sentMessages, received: receivedMessages },
      verifiedContacts,
      verifiedBankAccounts,
      phones,
      inquiryOrders,
      inquiryRequests,
      notifications,
      outboundMessages,
      wallet,
      walletTransactions,
      reports,
    };
  }

  async updateUserStatus(
    id: string,
    dto: UpdateUserStatusDto,
    actorId?: string,
  ) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        role: true,
        fullName: true,
        phone: true,
        email: true,
      },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    if (user.role === "ADMIN") {
      throw new ForbiddenException("امکان تغییر وضعیت حساب ادمین وجود ندارد");
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { status: dto.status },
      select: { id: true, status: true },
    });

    if (dto.status === "SUSPENDED") {
      await this.sessions.revokeAll(id);
      await this.sessions.markBlocked(id);
    } else {
      await this.sessions.unmarkBlocked(id);
    }

    await this.auditLog.record({
      category: AuditLogCategory.ADMIN,
      action: "admin.user.status",
      summary: `تغییر وضعیت کاربر «${user.fullName || user.phone || user.email || id}» به ${dto.status}`,
      actorId: actorId ?? null,
      actorRole: "ADMIN",
      targetType: "user",
      targetId: id,
      targetLabel: user.fullName || user.phone || user.email || id,
      metadata: { status: dto.status },
    });

    return updated;
  }

  async deleteUser(id: string, actorId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        role: true,
        fullName: true,
        phone: true,
        email: true,
        nationalId: true,
      },
    });
    if (!user) {
      throw new NotFoundException("کاربر یافت نشد");
    }
    if (user.role === "ADMIN" || user.id === actorId) {
      throw new ForbiddenException("امکان حذف حساب ادمین وجود ندارد");
    }

    const label = user.fullName || user.phone || user.email || id;
    await this.prisma.$transaction(async (tx) => {
      await purgeUser(tx, id);
    });

    await this.auditLog.record({
      category: AuditLogCategory.ADMIN,
      action: "admin.user.delete",
      summary: `حذف کامل کاربر «${label}» و تمامی داده‌های مرتبط`,
      actorId,
      actorRole: "ADMIN",
      targetType: "user",
      targetId: id,
      targetLabel: label,
      metadata: {
        phone: user.phone,
        email: user.email,
        nationalId: user.nationalId,
      },
    });

    await this.sessions.revokeAll(id);
    await this.sessions.markBlocked(id);

    return { id };
  }

  listBusinesses(query: {
    status?: BusinessStatusInput;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    return this.businesses.adminList(query);
  }

  businessDetail(id: string) {
    return this.businesses.adminDetail(id);
  }

  updateBusiness(id: string, dto: UpdateBusinessDto) {
    return this.businesses.adminUpdate(id, dto);
  }

  updateBusinessStatus(id: string, dto: UpdateBusinessStatusDto) {
    return this.businesses.adminSetStatus(id, dto);
  }

  async deleteBusiness(id: string, actorId?: string) {
    const business = await this.prisma.business.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, slug: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    await this.prisma.$transaction([
      this.prisma.payment.deleteMany({ where: { businessId: id } }),
      this.prisma.business.delete({ where: { id } }),
    ]);
    await this.auditLog.record({
      category: AuditLogCategory.ADMIN,
      action: "admin.business.delete",
      summary: `حذف کامل کسب‌وکار «${business.name}»`,
      actorId: actorId ?? null,
      actorRole: "ADMIN",
      targetType: "business",
      targetId: id,
      targetLabel: business.name,
      metadata: { slug: business.slug },
    });
    return { id };
  }

  async listReports(query: {
    status?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BusinessReportWhereInput = {};
    if (
      query.status &&
      BUSINESS_REPORT_STATUSES.includes(
        query.status as BusinessReportStatusInput,
      )
    ) {
      where.status = query.status as BusinessReportStatus;
    }
    if (query.search) {
      where.OR = [
        { reason: { contains: query.search, mode: "insensitive" } },
        { details: { contains: query.search, mode: "insensitive" } },
        {
          business: {
            name: { contains: query.search, mode: "insensitive" },
          },
        },
        {
          user: {
            fullName: { contains: query.search, mode: "insensitive" },
          },
        },
        { user: { phone: { contains: query.search } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.businessReport.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          reason: true,
          details: true,
          status: true,
          createdAt: true,
          resolvedAt: true,
          business: {
            select: {
              id: true,
              name: true,
              slug: true,
              publicCode: true,
              logoUrl: true,
            },
          },
          user: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.businessReport.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async updateReportStatus(id: string, dto: UpdateBusinessReportDto) {
    const report = await this.prisma.businessReport.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!report) {
      throw new NotFoundException("گزارش یافت نشد");
    }
    return this.prisma.businessReport.update({
      where: { id },
      data: {
        status: dto.status as BusinessReportStatus,
        resolvedAt: dto.status === "OPEN" ? null : new Date(),
      },
      select: {
        id: true,
        status: true,
        resolvedAt: true,
      },
    });
  }

  listCategories() {
    return this.categories.findAll();
  }

  createCategory(dto: CreateCategoryDto) {
    return this.categories.create(dto);
  }

  updateCategory(id: string, dto: UpdateCategoryDto) {
    return this.categories.update(id, dto);
  }

  removeCategory(id: string) {
    return this.categories.remove(id);
  }

  listCities() {
    return this.cities.findAll();
  }

  createCity(dto: CreateCityDto) {
    return this.cities.create(dto);
  }

  updateCity(id: string, dto: UpdateCityDto) {
    return this.cities.update(id, dto);
  }

  removeCity(id: string) {
    return this.cities.remove(id);
  }

  listTaxonomyRequests(query: { type?: string; status?: string }) {
    const where: Prisma.TaxonomyRequestWhereInput = {};
    if (query.type === "CITY" || query.type === "CATEGORY") {
      where.type = query.type;
    }
    if (
      query.status === "PENDING" ||
      query.status === "APPROVED" ||
      query.status === "REJECTED"
    ) {
      where.status = query.status;
    } else {
      where.status = "PENDING";
    }
    return this.prisma.taxonomyRequest.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
      include: {
        business: { select: { id: true, name: true, status: true } },
      },
    });
  }

  async resolveTaxonomyRequest(
    actorId: string,
    id: string,
    dto: { action: "approve" | "reject"; note?: string },
  ) {
    const request = await this.prisma.taxonomyRequest.findUnique({
      where: { id },
    });
    if (!request) {
      throw new NotFoundException("درخواست یافت نشد");
    }

    if (dto.action === "approve") {
      const entityId = await this.ensureTaxonomyEntity(
        request.type,
        request.name,
      );
      if (request.businessId) {
        await this.prisma.business.update({
          where: { id: request.businessId },
          data:
            request.type === "CITY"
              ? { cityId: entityId, requestedCityName: null }
              : { categoryId: entityId, requestedCategoryName: null },
        });
      }
      const updated = await this.prisma.taxonomyRequest.update({
        where: { id },
        data: {
          status: "APPROVED",
          resolvedAt: new Date(),
          resolvedById: actorId,
          note: dto.note?.trim() || null,
        },
      });
      await this.auditLog.record({
        category: AuditLogCategory.ADMIN,
        action: "admin.taxonomy.request",
        summary: `تأیید درخواست ${
          request.type === "CITY" ? "شهر" : "دسته‌بندی"
        } «${request.name}»`,
        actorId,
        targetType: "taxonomy-request",
        targetId: id,
        targetLabel: request.name,
      });
      return updated;
    }

    const updated = await this.prisma.taxonomyRequest.update({
      where: { id },
      data: {
        status: "REJECTED",
        resolvedAt: new Date(),
        resolvedById: actorId,
        note: dto.note?.trim() || null,
      },
    });
    await this.auditLog.record({
      category: AuditLogCategory.ADMIN,
      action: "admin.taxonomy.request",
      summary: `رد درخواست ${
        request.type === "CITY" ? "شهر" : "دسته‌بندی"
      } «${request.name}»`,
      actorId,
      targetType: "taxonomy-request",
      targetId: id,
      targetLabel: request.name,
    });
    return updated;
  }

  private async ensureTaxonomyEntity(
    type: "CITY" | "CATEGORY",
    name: string,
  ): Promise<string> {
    const trimmed = name.trim();
    if (type === "CITY") {
      const existing = await this.prisma.city.findFirst({
        where: { name: { equals: trimmed, mode: "insensitive" } },
        select: { id: true },
      });
      if (existing) {
        return existing.id;
      }
      try {
        const created = await this.cities.create({ name: trimmed });
        return created.id;
      } catch {
        const fallback = await this.prisma.city.findFirst({
          where: { name: { equals: trimmed, mode: "insensitive" } },
          select: { id: true },
        });
        if (fallback) {
          return fallback.id;
        }
        throw new BadRequestException("ساخت شهر ناموفق بود");
      }
    }
    const existing = await this.prisma.category.findFirst({
      where: { name: { equals: trimmed, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) {
      return existing.id;
    }
    try {
      const created = await this.categories.create({ name: trimmed });
      return created.id;
    } catch {
      const fallback = await this.prisma.category.findFirst({
        where: { name: { equals: trimmed, mode: "insensitive" } },
        select: { id: true },
      });
      if (fallback) {
        return fallback.id;
      }
      throw new BadRequestException("ساخت دسته‌بندی ناموفق بود");
    }
  }
}
