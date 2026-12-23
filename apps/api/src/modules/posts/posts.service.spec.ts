/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class HttpException extends Error {}
  class BadRequestException extends HttpException {}
  class ForbiddenException extends HttpException {}
  class NotFoundException extends HttpException {}
  return {
    BadRequestException,
    ForbiddenException,
    Injectable: () => () => undefined,
    NotFoundException,
  };
});

jest.mock("../business-access/business-access.service", () => ({
  BusinessAccessService: class BusinessAccessService {},
}));

jest.mock("../notifications/notifications.service", () => ({
  NotificationsService: class NotificationsService {},
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

import type { PrismaService } from "../../common/prisma/prisma.service";
import type { BusinessAccessService } from "../business-access/business-access.service";
import type { NotificationsService } from "../notifications/notifications.service";
import { PostsService } from "./posts.service";

function postRow(status: "APPROVED" | "REJECTED") {
  return {
    id: "post-1",
    businessId: "business-1",
    content: "خدمات جدید",
    images: null,
    status,
    publishedAt: status === "APPROVED" ? new Date() : null,
    reviewedAt: new Date(),
    rejectionReason: status === "REJECTED" ? "محتوای پست مورد تأیید نیست" : null,
    likeCount: 0,
    commentCount: 0,
    shareCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    business: {
      id: "business-1",
      slug: "clinic",
      publicCode: "12345",
      name: "مطب نمونه",
      logoUrl: null,
      isVerified: true,
      _count: { followers: 0 },
    },
    createdBy: {
      id: "user-1",
      fullName: "منشی مطب",
      avatarUrl: null,
    },
  };
}

function createService() {
  const prisma = {
    businessPost: {
      findFirst: jest.fn().mockResolvedValue({
        id: "post-1",
        publishedAt: null,
        createdById: "user-1",
        businessId: "business-1",
        business: { name: "مطب نمونه" },
      }),
      update: jest.fn().mockImplementation(
        ({ data }: { data: { status: "APPROVED" | "REJECTED" } }) =>
          Promise.resolve(postRow(data.status)),
      ),
    },
    businessPostComment: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    async (callback: (tx: typeof prisma) => Promise<unknown>) =>
      callback(prisma),
  );
  const access = { resolve: jest.fn() };
  const notifications = { emit: jest.fn().mockResolvedValue(undefined) };
  const service = new PostsService(
    prisma as unknown as PrismaService,
    access as unknown as BusinessAccessService,
    notifications as unknown as NotificationsService,
  );
  return { service, access, notifications, prisma };
}

describe("PostsService.adminReview", () => {
  it("notifies the author when a post is approved", async () => {
    const { service, notifications } = createService();

    await service.adminReview("post-1", "admin-1", { action: "approve" });

    expect(notifications.emit).toHaveBeenCalledWith(
      "post.approved",
      "user-1",
      expect.objectContaining({
        postId: "post-1",
        businessId: "business-1",
        link: "/posts/post-1",
      }),
    );
  });

  it("notifies the author with the rejection reason", async () => {
    const { service, notifications } = createService();

    await service.adminReview("post-1", "admin-1", {
      action: "reject",
      reason: "اطلاعات ناقص است",
    });

    expect(notifications.emit).toHaveBeenCalledWith(
      "post.rejected",
      "user-1",
      expect.objectContaining({
        postId: "post-1",
        reason: "اطلاعات ناقص است",
      }),
    );
  });

  it("requires POSTS_MODERATE to list business post comments", async () => {
    const { service, access } = createService();

    await service.listCommentsForBusiness("user-1", "business-1", {});

    expect(access.resolve).toHaveBeenCalledWith(
      "user-1",
      "business-1",
      "POSTS_MODERATE",
    );
  });

  it("updates commentCount when a business hides a visible comment", async () => {
    const { service, prisma } = createService();
    prisma.businessPostComment.findFirst.mockResolvedValue({
      id: "comment-1",
      postId: "post-1",
      status: "VISIBLE",
    });
    prisma.businessPostComment.update.mockResolvedValue({
      id: "comment-1",
      postId: "post-1",
      body: "نظر",
      status: "HIDDEN",
      createdAt: new Date(),
      user: { id: "user-2", fullName: "کاربر", avatarUrl: null },
      post: { id: "post-1", content: "پست" },
    });

    await service.moderateCommentForBusiness(
      "user-1",
      "business-1",
      "comment-1",
      { status: "HIDDEN" },
    );

    expect(prisma.businessPost.update).toHaveBeenCalledWith({
      where: { id: "post-1" },
      data: { commentCount: { decrement: 1 } },
    });
  });
});
