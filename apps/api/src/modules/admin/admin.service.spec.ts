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

jest.mock("../../common/auth/session.store", () => ({
  SessionStore: class SessionStore {},
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

jest.mock("../banner-ads/banner-ads.service", () => ({
  BannerAdsService: class BannerAdsService {},
}));

jest.mock("../businesses/businesses.service", () => ({
  BusinessesService: class BusinessesService {},
}));

jest.mock("../categories/categories.service", () => ({
  CategoriesService: class CategoriesService {},
}));

jest.mock("../cities/cities.service", () => ({
  CitiesService: class CitiesService {},
}));

jest.mock("../posts/posts.service", () => ({
  PostsService: class PostsService {},
}));

jest.mock("../reviews/reviews.service", () => ({
  ReviewsService: class ReviewsService {},
}));

import { AdminService } from "./admin.service";

function createService() {
  const tx = {
    businessAdmin: { deleteMany: jest.fn() },
    businessPost: { deleteMany: jest.fn() },
    businessPostShare: { deleteMany: jest.fn() },
    inquiryRequest: { deleteMany: jest.fn() },
    inquiryOrder: { deleteMany: jest.fn() },
    verifiedContact: { deleteMany: jest.fn() },
    verifiedBankAccount: { deleteMany: jest.fn() },
    supportTicket: { deleteMany: jest.fn() },
    chatConversation: { deleteMany: jest.fn() },
    outboundMessage: { deleteMany: jest.fn() },
    user: { delete: jest.fn() },
  };
  const prisma = {
    user: {
      findFirst: jest.fn(),
    },
    business: {
      findFirst: jest.fn(),
      delete: jest.fn(),
    },
    payment: { deleteMany: jest.fn() },
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === "function"
        ? Promise.resolve((arg as (client: typeof tx) => unknown)(tx))
        : Promise.resolve(arg),
    ),
  };
  const sessions = {
    revokeAll: jest.fn().mockResolvedValue(undefined),
    markBlocked: jest.fn().mockResolvedValue(undefined),
  };
  const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new AdminService(
    prisma as never,
    sessions as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    auditLog as never,
  );
  return { service, prisma, tx, sessions, auditLog };
}

describe("AdminService.deleteUser", () => {
  it("rejects deleting admin accounts", async () => {
    const { service, prisma } = createService();
    prisma.user.findFirst.mockResolvedValue({ id: "admin-1", role: "ADMIN" });

    await expect(service.deleteUser("admin-1", "other-admin")).rejects.toThrow(
      "امکان حذف حساب ادمین وجود ندارد",
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("deletes related records and the user", async () => {
    const { service, prisma, tx, sessions, auditLog } = createService();
    prisma.user.findFirst.mockResolvedValue({
      id: "user-1",
      role: "USER",
      fullName: "کاربر نمونه",
      phone: "09120000000",
      email: null,
      nationalId: null,
    });

    await expect(service.deleteUser("user-1", "admin-1")).resolves.toEqual({
      id: "user-1",
    });

    expect(tx.businessAdmin.deleteMany).toHaveBeenCalledWith({
      where: { OR: [{ userId: "user-1" }, { invitedById: "user-1" }] },
    });
    expect(tx.businessPost.deleteMany).toHaveBeenCalledWith({
      where: { createdById: "user-1" },
    });
    expect(tx.inquiryRequest.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
    expect(tx.inquiryOrder.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
    expect(tx.supportTicket.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
    expect(tx.chatConversation.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
    expect(tx.outboundMessage.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
    });
    expect(tx.user.delete).toHaveBeenCalledWith({
      where: { id: "user-1" },
    });
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "admin.user.delete" }),
    );
    expect(sessions.revokeAll).toHaveBeenCalledWith("user-1");
    expect(sessions.markBlocked).toHaveBeenCalledWith("user-1");
  });
});

describe("AdminService.deleteBusiness", () => {
  it("deletes related payments and the business", async () => {
    const { service, prisma } = createService();
    prisma.business.findFirst.mockResolvedValue({ id: "business-1" });

    await expect(service.deleteBusiness("business-1")).resolves.toEqual({
      id: "business-1",
    });

    expect(prisma.payment.deleteMany).toHaveBeenCalledWith({
      where: { businessId: "business-1" },
    });
    expect(prisma.business.delete).toHaveBeenCalledWith({
      where: { id: "business-1" },
    });
  });
});
