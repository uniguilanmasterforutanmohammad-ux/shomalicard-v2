/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class HttpException extends Error {}
  class BadRequestException extends HttpException {}
  class ConflictException extends HttpException {}
  class NotFoundException extends HttpException {}
  return {
    BadRequestException,
    ConflictException,
    Injectable: () => () => undefined,
    NotFoundException,
  };
});

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

jest.mock("../business-access/business-access.service", () => ({
  BusinessAccessService: class BusinessAccessService {},
}));

jest.mock("../notifications/notifications.service", () => ({
  NotificationsService: class NotificationsService {},
}));

import type { PrismaService } from "../../common/prisma/prisma.service";
import type { BusinessAccessService } from "../business-access/business-access.service";
import { BusinessAdminsService } from "./business-admins.service";

describe("BusinessAdminsService.update", () => {
  it("resolves a pending invite by phone/national ID and activates it", async () => {
    const prisma = {
      businessAdmin: {
        findFirst: jest.fn().mockResolvedValue({
          id: "admin-1",
          phone: "09121111111",
          nationalId: "0012345678",
          status: "PENDING",
          userId: null,
        }),
        update: jest.fn().mockResolvedValue({ id: "admin-1" }),
      },
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: "user-1",
          phone: "09121111111",
          nationalId: "0012345678",
          identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
        }),
      },
      userPhone: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const access = {
      resolve: jest.fn().mockResolvedValue({
        business: { name: "مطب نمونه" },
      }),
    };
    const notifications = { emit: jest.fn().mockResolvedValue(undefined) };
    const service = new BusinessAdminsService(
      prisma as unknown as PrismaService,
      access as unknown as BusinessAccessService,
      notifications as never,
    );

    await service.update("owner-1", "business-1", "admin-1", {
      status: "ACTIVE",
    });

    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { phone: "09121111111" },
            { nationalId: "0012345678" },
          ],
        }),
      }),
    );
    expect(prisma.businessAdmin.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "ACTIVE",
          userId: "user-1",
          verifiedAt: expect.any(Date),
        }),
      }),
    );
    expect(notifications.emit).toHaveBeenCalledWith(
      "business.admin.activated",
      "user-1",
      expect.objectContaining({ businessId: "business-1" }),
    );
  });
});
