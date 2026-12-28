import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { Prisma, type BusinessPostStatus } from "../../generated/prisma/client";
import { BusinessAccessService } from "../business-access/business-access.service";
import { NotificationsService } from "../notifications/notifications.service";
import {
  collectAllowedPostPhones,
  collectAllowedPostUrls,
  parsePostImages,
  resolvePostStatus,
  validatePostContent,
  validatePostContentLinks,
  validatePostImages,
  isPostingAllowed,
  normalizePostContent,
} from "./posts.helpers";
import { CreatePostDto } from "./dto/create-post.dto";
import { UpdatePostDto } from "./dto/update-post.dto";
import { QueryFeedDto } from "./dto/query-feed.dto";
import { CreatePostCommentDto } from "./dto/create-comment.dto";
import { SharePostDto } from "./dto/share-post.dto";
import {
  ModeratePostCommentDto,
  QueryAdminPostsDto,
  ReviewPostDto,
} from "./dto/admin-post.dto";
import { UpdatePostSettingsDto } from "./dto/update-post-settings.dto";

const POST_STATUSES: BusinessPostStatus[] = [
  "DRAFT",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "ARCHIVED",
];

const businessSummarySelect = {
  id: true,
  slug: true,
  publicCode: true,
  name: true,
  logoUrl: true,
  isVerified: true,
  _count: { select: { followers: true } },
} as const;

const postAuthorSelect = {
  id: true,
  fullName: true,
  avatarUrl: true,
} as const;

const postSelect = {
  id: true,
  businessId: true,
  content: true,
  images: true,
  status: true,
  publishedAt: true,
  reviewedAt: true,
  rejectionReason: true,
  likeCount: true,
  commentCount: true,
  shareCount: true,
  viewCount: true,
  createdAt: true,
  updatedAt: true,
  business: { select: businessSummarySelect },
  createdBy: { select: postAuthorSelect },
} as const;

type PostRow = Prisma.BusinessPostGetPayload<{ select: typeof postSelect }>;

const commentSelect = {
  id: true,
  body: true,
  status: true,
  createdAt: true,
  user: { select: { id: true, fullName: true, avatarUrl: true } },
} as const;

const adminCommentSelect = {
  id: true,
  postId: true,
  body: true,
  status: true,
  createdAt: true,
  user: { select: { id: true, fullName: true, phone: true } },
  post: {
    select: {
      id: true,
      content: true,
      business: { select: { id: true, name: true, slug: true } },
    },
  },
} as const;

const businessCommentSelect = {
  id: true,
  postId: true,
  body: true,
  status: true,
  createdAt: true,
  user: { select: { id: true, fullName: true, avatarUrl: true } },
  post: { select: { id: true, content: true } },
} as const;

@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Settings & eligibility
  // ---------------------------------------------------------------------------

  async getSettings() {
    return this.prisma.businessPostSetting.upsert({
      where: { id: "global" },
      create: { id: "global" },
      update: {},
    });
  }

  async updateSettings(dto: UpdatePostSettingsDto, adminId: string) {
    return this.prisma.businessPostSetting.upsert({
      where: { id: "global" },
      create: { id: "global", ...dto, updatedById: adminId },
      update: { ...dto, updatedById: adminId },
    });
  }

  private async getPackagePostingEnabled(businessId: string): Promise<boolean> {
    const subscription = await this.prisma.storeSubscription.findFirst({
      where: {
        businessId,
        status: "ACTIVE",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { createdAt: "desc" },
      select: { package: { select: { postingEnabled: true } } },
    });
    return subscription?.package.postingEnabled === true;
  }

  private async assertPostingEnabled(businessId: string) {
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new BadRequestException("بخش پست کسب‌وکارها غیرفعال است");
    }
    const packageEnabled = await this.getPackagePostingEnabled(businessId);
    if (!isPostingAllowed({ globalEnabled: settings.isEnabled, packagePostingEnabled: packageEnabled })) {
      throw new ForbiddenException(
        "اشتراک فعلی کسب‌وکار امکان انتشار پست را ندارد",
      );
    }
    return settings;
  }

  private serializePost(row: PostRow) {
    const { _count, ...business } = row.business;
    return {
      id: row.id,
      businessId: row.businessId,
      content: row.content,
      images: parsePostImages(row.images),
      status: row.status,
      publishedAt: row.publishedAt,
      reviewedAt: row.reviewedAt,
      rejectionReason: row.rejectionReason,
      likeCount: row.likeCount,
      commentCount: row.commentCount,
      shareCount: row.shareCount,
      viewCount: row.viewCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      business: { ...business, followerCount: _count.followers },
      author: row.createdBy,
    };
  }

  private async assertApprovedPost(postId: string) {
    const post = await this.prisma.businessPost.findFirst({
      where: {
        id: postId,
        status: "APPROVED",
        deletedAt: null,
        business: { deletedAt: null, status: "ACTIVE" },
      },
      select: { id: true, businessId: true },
    });
    if (!post) {
      throw new NotFoundException("پست یافت نشد");
    }
    return post;
  }

  // ---------------------------------------------------------------------------
  // Business management
  // ---------------------------------------------------------------------------

  async listForBusiness(
    userId: string,
    businessId: string,
    query: { page?: number; pageSize?: number },
  ) {
    const access = await this.access.resolve(
      userId,
      businessId,
      "POSTS_MANAGE",
    );
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BusinessPostWhereInput = {
      businessId,
      deletedAt: null,
    };
    const [rows, total, settings, packageEnabled] = await Promise.all([
      this.prisma.businessPost.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: postSelect,
      }),
      this.prisma.businessPost.count({ where }),
      this.getSettings(),
      this.getPackagePostingEnabled(businessId),
    ]);
    return {
      items: rows.map((row) => this.serializePost(row)),
      total,
      page,
      pageSize,
      postingEnabled: isPostingAllowed({
        globalEnabled: settings.isEnabled,
        packagePostingEnabled: packageEnabled,
      }),
      autoApprove: settings.autoApprove,
      maxImages: settings.maxImages,
      maxContentLength: settings.maxContentLength,
      allowImages: settings.allowImages,
      access: {
        isOwner: access.isOwner,
        permissions: access.permissions,
      },
    };
  }

  async createForBusiness(
    userId: string,
    businessId: string,
    dto: CreatePostDto,
  ) {
    await this.access.resolve(userId, businessId, "POSTS_MANAGE");
    const settings = await this.assertPostingEnabled(businessId);
    const content = normalizePostContent(dto.content);
    const contentError = validatePostContent({
      content,
      maxLength: settings.maxContentLength,
    });
    if (contentError) {
      throw new BadRequestException(contentError);
    }
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { phone: true, phones: true, socialLinks: true },
    });
    const linkError = validatePostContentLinks({
      content,
      allowedUrls: collectAllowedPostUrls(business?.socialLinks),
      allowedPhones: collectAllowedPostPhones(
        business?.phone,
        business?.phones,
      ),
    });
    if (linkError) {
      throw new BadRequestException(linkError);
    }
    const images = dto.images ?? [];
    const imageError = validatePostImages({
      images,
      allowImages: settings.allowImages,
      maxImages: settings.maxImages,
    });
    if (imageError) {
      throw new BadRequestException(imageError);
    }
    const status = resolvePostStatus(settings.autoApprove);
    const row = await this.prisma.businessPost.create({
      data: {
        businessId,
        createdById: userId,
        content,
        images: images.length ? images : Prisma.JsonNull,
        status,
        publishedAt: status === "APPROVED" ? new Date() : null,
      },
      select: postSelect,
    });
    return this.serializePost(row);
  }

  async updateForBusiness(
    userId: string,
    businessId: string,
    postId: string,
    dto: UpdatePostDto,
  ) {
    await this.access.resolve(userId, businessId, "POSTS_MANAGE");
    const settings = await this.assertPostingEnabled(businessId);
    const post = await this.prisma.businessPost.findFirst({
      where: { id: postId, businessId, deletedAt: null },
      select: { id: true, content: true, images: true, publishedAt: true },
    });
    if (!post) {
      throw new NotFoundException("پست یافت نشد");
    }
    const content =
      dto.content !== undefined
        ? normalizePostContent(dto.content)
        : post.content;
    const contentError = validatePostContent({
      content,
      maxLength: settings.maxContentLength,
    });
    if (contentError) {
      throw new BadRequestException(contentError);
    }
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { phone: true, phones: true, socialLinks: true },
    });
    const linkError = validatePostContentLinks({
      content,
      allowedUrls: collectAllowedPostUrls(business?.socialLinks),
      allowedPhones: collectAllowedPostPhones(
        business?.phone,
        business?.phones,
      ),
    });
    if (linkError) {
      throw new BadRequestException(linkError);
    }
    const images =
      dto.images !== undefined ? dto.images : parsePostImages(post.images);
    const imageError = validatePostImages({
      images,
      allowImages: settings.allowImages,
      maxImages: settings.maxImages,
    });
    if (imageError) {
      throw new BadRequestException(imageError);
    }
    const status = resolvePostStatus(settings.autoApprove);
    const row = await this.prisma.businessPost.update({
      where: { id: post.id },
      data: {
        content,
        images: images.length ? images : Prisma.JsonNull,
        status,
        rejectionReason: null,
        reviewedAt: null,
        reviewedById: null,
        publishedAt:
          status === "APPROVED" ? (post.publishedAt ?? new Date()) : null,
      },
      select: postSelect,
    });
    return this.serializePost(row);
  }

  async removeForBusiness(userId: string, businessId: string, postId: string) {
    await this.access.resolve(userId, businessId, "POSTS_MANAGE");
    const post = await this.prisma.businessPost.findFirst({
      where: { id: postId, businessId, deletedAt: null },
      select: { id: true },
    });
    if (!post) {
      throw new NotFoundException("پست یافت نشد");
    }
    await this.prisma.businessPost.update({
      where: { id: post.id },
      data: { deletedAt: new Date() },
    });
    return { id: post.id, deleted: true };
  }

  async listCommentsForBusiness(
    userId: string,
    businessId: string,
    query: { status?: string; search?: string; page?: number; pageSize?: number },
  ) {
    await this.access.resolve(userId, businessId, "POSTS_MODERATE");
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BusinessPostCommentWhereInput = {
      deletedAt: null,
      post: { businessId, deletedAt: null },
    };
    if (query.status === "VISIBLE" || query.status === "HIDDEN") {
      where.status = query.status;
    }
    if (query.search) {
      where.OR = [
        { body: { contains: query.search, mode: "insensitive" } },
        {
          user: {
            fullName: { contains: query.search, mode: "insensitive" },
          },
        },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.businessPostComment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: businessCommentSelect,
      }),
      this.prisma.businessPostComment.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async moderateCommentForBusiness(
    userId: string,
    businessId: string,
    commentId: string,
    dto: ModeratePostCommentDto,
  ) {
    await this.access.resolve(userId, businessId, "POSTS_MODERATE");
    const comment = await this.prisma.businessPostComment.findFirst({
      where: {
        id: commentId,
        deletedAt: null,
        post: { businessId, deletedAt: null },
      },
      select: { id: true, postId: true, status: true },
    });
    if (!comment) {
      throw new NotFoundException("نظر یافت نشد");
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.businessPostComment.update({
        where: { id: commentId },
        data: { status: dto.status },
        select: businessCommentSelect,
      });
      if (comment.status !== dto.status) {
        await tx.businessPost.update({
          where: { id: comment.postId },
          data: {
            commentCount:
              dto.status === "HIDDEN"
                ? { decrement: 1 }
                : { increment: 1 },
          },
        });
      }
      return row;
    });
  }

  // ---------------------------------------------------------------------------
  // Public feed
  // ---------------------------------------------------------------------------

  async listFeed(userId: string | null, query: QueryFeedDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const businessWhere: Prisma.BusinessWhereInput = {
      deletedAt: null,
      status: "ACTIVE",
    };
    if (query.business) {
      businessWhere.OR = [
        { slug: query.business },
        { publicCode: query.business },
      ];
    }
    const where: Prisma.BusinessPostWhereInput = {
      status: "APPROVED",
      deletedAt: null,
      business: businessWhere,
    };
    if (query.businessId) {
      where.businessId = query.businessId;
    }
    if (query.tab === "following") {
      if (!userId) {
        throw new ForbiddenException(
          "برای مشاهده فید دنبال‌شده‌ها وارد حساب شوید",
        );
      }
      const follows = await this.prisma.businessFollow.findMany({
        where: { userId },
        select: { businessId: true },
      });
      const ids = follows.map((item) => item.businessId);
      if (query.businessId) {
        where.businessId = ids.includes(query.businessId)
          ? query.businessId
          : "__none__";
      } else {
        where.businessId = { in: ids };
      }
    }

    const [rows, total] = await Promise.all([
      this.prisma.businessPost.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: postSelect,
      }),
      this.prisma.businessPost.count({ where }),
    ]);

    const items = await this.enrichWithUserState(rows, userId);
    return { items, total, page, pageSize };
  }

  async listBusinessPosts(
    identifier: string,
    userId: string | null,
    query: { page?: number; pageSize?: number },
  ) {
    const business = await this.prisma.business.findFirst({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        OR: [{ slug: identifier }, { publicCode: identifier }],
      },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.BusinessPostWhereInput = {
      businessId: business.id,
      status: "APPROVED",
      deletedAt: null,
    };
    const [rows, total] = await Promise.all([
      this.prisma.businessPost.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: postSelect,
      }),
      this.prisma.businessPost.count({ where }),
    ]);
    const items = await this.enrichWithUserState(rows, userId);
    return { items, total, page, pageSize };
  }

  async getPost(postId: string, userId: string | null) {
    const row = await this.prisma.businessPost.findFirst({
      where: {
        id: postId,
        status: "APPROVED",
        deletedAt: null,
        business: { deletedAt: null, status: "ACTIVE" },
      },
      select: postSelect,
    });
    if (!row) {
      throw new NotFoundException("پست یافت نشد");
    }
    const [enriched] = await this.enrichWithUserState([row], userId);
    const comments = await this.prisma.businessPostComment.findMany({
      where: { postId, status: "VISIBLE", deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: commentSelect,
    });
    return { ...enriched, comments };
  }

  async recordView(postId: string) {
    await this.assertApprovedPost(postId);
    const post = await this.prisma.businessPost.update({
      where: { id: postId },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true },
    });
    return { viewCount: post.viewCount };
  }

  async listUserPosts(
    userId: string,
    kind: "liked" | "saved" | "following",
    query: { page?: number; pageSize?: number },
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    const baseWhere: Prisma.BusinessPostWhereInput = {
      status: "APPROVED",
      deletedAt: null,
      business: { deletedAt: null, status: "ACTIVE" },
    };
    if (kind === "liked") {
      baseWhere.likes = { some: { userId } };
    } else if (kind === "saved") {
      baseWhere.bookmarks = { some: { userId } };
    } else {
      baseWhere.business = {
        deletedAt: null,
        status: "ACTIVE",
        followers: { some: { userId } },
      };
    }
    const [rows, total] = await Promise.all([
      this.prisma.businessPost.findMany({
        where: baseWhere,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: postSelect,
      }),
      this.prisma.businessPost.count({ where: baseWhere }),
    ]);
    const items = await this.enrichWithUserState(rows, userId);
    return { items, total, page, pageSize };
  }

  private async enrichWithUserState(rows: PostRow[], userId: string | null) {
    const postIds = rows.map((row) => row.id);
    const businessIds = Array.from(new Set(rows.map((row) => row.businessId)));
    let likedPostIds = new Set<string>();
    let bookmarkedPostIds = new Set<string>();
    let followedBusinessIds = new Set<string>();
    if (userId && postIds.length > 0) {
      const [likes, bookmarks, follows] = await Promise.all([
        this.prisma.businessPostLike.findMany({
          where: { userId, postId: { in: postIds } },
          select: { postId: true },
        }),
        this.prisma.businessPostBookmark.findMany({
          where: { userId, postId: { in: postIds } },
          select: { postId: true },
        }),
        this.prisma.businessFollow.findMany({
          where: { userId, businessId: { in: businessIds } },
          select: { businessId: true },
        }),
      ]);
      likedPostIds = new Set(likes.map((item) => item.postId));
      bookmarkedPostIds = new Set(bookmarks.map((item) => item.postId));
      followedBusinessIds = new Set(follows.map((item) => item.businessId));
    }
    return rows.map((row) => ({
      ...this.serializePost(row),
      isLiked: likedPostIds.has(row.id),
      isBookmarked: bookmarkedPostIds.has(row.id),
      isFollowingBusiness: followedBusinessIds.has(row.businessId),
    }));
  }

  async like(postId: string, userId: string) {
    await this.assertApprovedPost(postId);
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.businessPostLike.findUnique({
        where: { postId_userId: { postId, userId } },
        select: { id: true },
      });
      if (existing) {
        return;
      }
      await tx.businessPostLike.create({ data: { postId, userId } });
      await tx.businessPost.update({
        where: { id: postId },
        data: { likeCount: { increment: 1 } },
      });
    });
    const post = await this.prisma.businessPost.findUnique({
      where: { id: postId },
      select: { likeCount: true },
    });
    return { liked: true, likeCount: post?.likeCount ?? 0 };
  }

  async unlike(postId: string, userId: string) {
    await this.assertApprovedPost(postId);
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.businessPostLike.findUnique({
        where: { postId_userId: { postId, userId } },
        select: { id: true },
      });
      if (!existing) {
        return;
      }
      await tx.businessPostLike.delete({ where: { id: existing.id } });
      await tx.businessPost.update({
        where: { id: postId },
        data: { likeCount: { decrement: 1 } },
      });
    });
    const post = await this.prisma.businessPost.findUnique({
      where: { id: postId },
      select: { likeCount: true },
    });
    return { liked: false, likeCount: post?.likeCount ?? 0 };
  }

  async bookmark(postId: string, userId: string) {
    await this.assertApprovedPost(postId);
    await this.prisma.businessPostBookmark.upsert({
      where: { postId_userId: { postId, userId } },
      create: { postId, userId },
      update: {},
    });
    return { bookmarked: true };
  }

  async unbookmark(postId: string, userId: string) {
    await this.prisma.businessPostBookmark.deleteMany({
      where: { postId, userId },
    });
    return { bookmarked: false };
  }

  async listComments(postId: string) {
    await this.assertApprovedPost(postId);
    return this.prisma.businessPostComment.findMany({
      where: { postId, status: "VISIBLE", deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: commentSelect,
    });
  }

  async createComment(postId: string, userId: string, dto: CreatePostCommentDto) {
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new BadRequestException("بخش پست کسب‌وکارها غیرفعال است");
    }
    if (!settings.allowComments) {
      throw new ForbiddenException("ارسال نظر برای پست‌ها غیرفعال است");
    }
    await this.assertApprovedPost(postId);
    const body = dto.body.trim();
    if (!body) {
      throw new BadRequestException("متن نظر نمی‌تواند خالی باشد");
    }
    const [comment] = await this.prisma.$transaction([
      this.prisma.businessPostComment.create({
        data: { postId, userId, body },
        select: commentSelect,
      }),
      this.prisma.businessPost.update({
        where: { id: postId },
        data: { commentCount: { increment: 1 } },
      }),
    ]);
    return comment;
  }

  async removeComment(postId: string, commentId: string, userId: string) {
    const comment = await this.prisma.businessPostComment.findFirst({
      where: { id: commentId, postId, deletedAt: null },
      select: { id: true, userId: true, status: true },
    });
    if (!comment) {
      throw new NotFoundException("نظر یافت نشد");
    }
    if (comment.userId !== userId) {
      throw new ForbiddenException("فقط صاحب نظر می‌تواند آن را حذف کند");
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.businessPostComment.update({
        where: { id: commentId },
        data: { deletedAt: new Date(), status: "HIDDEN" },
      });
      if (comment.status === "VISIBLE") {
        await tx.businessPost.update({
          where: { id: postId },
          data: { commentCount: { decrement: 1 } },
        });
      }
    });
    return { id: commentId, deleted: true };
  }

  async share(postId: string, userId: string | null, dto: SharePostDto) {
    const settings = await this.getSettings();
    if (!settings.isEnabled) {
      throw new BadRequestException("بخش پست کسب‌وکارها غیرفعال است");
    }
    if (!settings.allowShares) {
      throw new ForbiddenException("اشتراک‌گذاری پست‌ها غیرفعال است");
    }
    await this.assertApprovedPost(postId);
    await this.prisma.$transaction([
      this.prisma.businessPostShare.create({
        data: { postId, userId, channel: dto.channel ?? "link" },
      }),
      this.prisma.businessPost.update({
        where: { id: postId },
        data: { shareCount: { increment: 1 } },
      }),
    ]);
    const post = await this.prisma.businessPost.findUnique({
      where: { id: postId },
      select: { shareCount: true },
    });
    return {
      shared: true,
      shareCount: post?.shareCount ?? 0,
      url: `/posts/${postId}`,
    };
  }

  async follow(businessId: string, userId: string) {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null, status: "ACTIVE" },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    await this.prisma.businessFollow.upsert({
      where: { businessId_userId: { businessId, userId } },
      create: { businessId, userId },
      update: {},
    });
    const followerCount = await this.prisma.businessFollow.count({
      where: { businessId },
    });
    return { following: true, followerCount };
  }

  async unfollow(businessId: string, userId: string) {
    await this.prisma.businessFollow.deleteMany({
      where: { businessId, userId },
    });
    const followerCount = await this.prisma.businessFollow.count({
      where: { businessId },
    });
    return { following: false, followerCount };
  }

  // ---------------------------------------------------------------------------
  // Admin moderation
  // ---------------------------------------------------------------------------

  async adminList(query: QueryAdminPostsDto & { page?: number; pageSize?: number }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BusinessPostWhereInput = { deletedAt: null };
    if (query.status && POST_STATUSES.includes(query.status as BusinessPostStatus)) {
      where.status = query.status as BusinessPostStatus;
    }
    if (query.businessId) {
      where.businessId = query.businessId;
    }
    if (query.search) {
      where.OR = [
        { content: { contains: query.search, mode: "insensitive" } },
        {
          business: {
            name: { contains: query.search, mode: "insensitive" },
          },
        },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.businessPost.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: postSelect,
      }),
      this.prisma.businessPost.count({ where }),
    ]);
    return {
      items: rows.map((row) => this.serializePost(row)),
      total,
      page,
      pageSize,
    };
  }

  async adminStats() {
    const [pending, approved, rejected, total, comments] = await Promise.all([
      this.prisma.businessPost.count({
        where: { status: "PENDING", deletedAt: null },
      }),
      this.prisma.businessPost.count({
        where: { status: "APPROVED", deletedAt: null },
      }),
      this.prisma.businessPost.count({
        where: { status: "REJECTED", deletedAt: null },
      }),
      this.prisma.businessPost.count({ where: { deletedAt: null } }),
      this.prisma.businessPostComment.count({ where: { deletedAt: null } }),
    ]);
    return { pending, approved, rejected, total, comments };
  }

  async adminReview(postId: string, adminId: string, dto: ReviewPostDto) {
    const post = await this.prisma.businessPost.findFirst({
      where: { id: postId, deletedAt: null },
      select: {
        id: true,
        publishedAt: true,
        createdById: true,
        businessId: true,
        business: { select: { name: true } },
      },
    });
    if (!post) {
      throw new NotFoundException("پست یافت نشد");
    }
    if (dto.action === "approve") {
      const row = await this.prisma.businessPost.update({
        where: { id: postId },
        data: {
          status: "APPROVED",
          publishedAt: post.publishedAt ?? new Date(),
          reviewedAt: new Date(),
          reviewedById: adminId,
          rejectionReason: null,
        },
        select: postSelect,
      });
      await this.notifications.emit("post.approved", post.createdById, {
        message: `پست «${post.business.name}» تأیید و منتشر شد.`,
        link: `/posts/${postId}`,
        postId,
        businessId: post.businessId,
        businessName: post.business.name,
      });
      return this.serializePost(row);
    }
    const reason = dto.reason?.trim() || "محتوای پست مورد تأیید نیست";
    const row = await this.prisma.businessPost.update({
      where: { id: postId },
      data: {
        status: "REJECTED",
        reviewedAt: new Date(),
        reviewedById: adminId,
        rejectionReason: reason,
      },
      select: postSelect,
    });
    await this.notifications.emit("post.rejected", post.createdById, {
      message: `پست «${post.business.name}» رد شد. دلیل: ${reason}`,
      link: `/posts/${postId}`,
      postId,
      businessId: post.businessId,
      businessName: post.business.name,
      reason,
    });
    return this.serializePost(row);
  }

  async adminListComments(query: {
    status?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BusinessPostCommentWhereInput = { deletedAt: null };
    if (query.status === "VISIBLE" || query.status === "HIDDEN") {
      where.status = query.status;
    }
    if (query.search) {
      where.OR = [
        { body: { contains: query.search, mode: "insensitive" } },
        {
          user: {
            fullName: { contains: query.search, mode: "insensitive" },
          },
        },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.businessPostComment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: adminCommentSelect,
      }),
      this.prisma.businessPostComment.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async adminModerateComment(commentId: string, dto: ModeratePostCommentDto) {
    const comment = await this.prisma.businessPostComment.findFirst({
      where: { id: commentId, deletedAt: null },
      select: { id: true, postId: true, status: true },
    });
    if (!comment) {
      throw new NotFoundException("نظر یافت نشد");
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.businessPostComment.update({
        where: { id: commentId },
        data: { status: dto.status },
        select: adminCommentSelect,
      });
      if (comment.status !== dto.status) {
        await tx.businessPost.update({
          where: { id: comment.postId },
          data: {
            commentCount:
              dto.status === "HIDDEN"
                ? { decrement: 1 }
                : { increment: 1 },
          },
        });
      }
      return row;
    });
  }
}
