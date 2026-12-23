/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class HttpException extends Error {}
  class ForbiddenException extends HttpException {}
  class NotFoundException extends HttpException {}
  return {
    ForbiddenException,
    Injectable: () => () => undefined,
    NotFoundException,
  };
});

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

import type { PrismaService } from "../../common/prisma/prisma.service";
import { BusinessAccessService } from "./business-access.service";

function createService() {
  const prisma = {
    business: {
      findFirst: jest.fn().mockResolvedValue({
        id: "business-1",
        ownerId: "owner-1",
        name: "مطب نمونه",
        slug: "clinic",
        publicCode: "12345",
      }),
    },
    businessAdmin: {
      findFirst: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    },
    userPhone: {
      findUnique: jest.fn(),
    },
  };
  const service = new BusinessAccessService(
    prisma as unknown as PrismaService,
  );
  return { service, prisma };
}

function adminRecord(userPhone: string) {
  return {
    id: "admin-1",
    phone: "09121111111",
    nationalId: "0012345678",
    permissions: ["POSTS_MANAGE"],
    lastAccessAt: null,
    user: {
      phone: userPhone,
      nationalId: "0012345678",
      identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
    },
  };
}

describe("BusinessAccessService.resolve", () => {
  it("accepts a delegated admin whose invited phone is the user's primary phone", async () => {
    const { service, prisma } = createService();
    prisma.businessAdmin.findFirst.mockResolvedValue(
      adminRecord("09121111111"),
    );
    prisma.userPhone.findUnique.mockResolvedValue(null);

    const result = await service.resolve(
      "user-1",
      "business-1",
      "POSTS_MANAGE",
    );

    expect(result.isOwner).toBe(false);
    expect(result.permissions).toEqual(["POSTS_MANAGE"]);
  });

  it("accepts a delegated admin whose invited phone is linked in UserPhone", async () => {
    const { service, prisma } = createService();
    prisma.businessAdmin.findFirst.mockResolvedValue(
      adminRecord("09120000000"),
    );
    prisma.userPhone.findUnique.mockResolvedValue({ userId: "user-1" });

    await expect(
      service.resolve("user-1", "business-1", "POSTS_MANAGE"),
    ).resolves.toMatchObject({ isOwner: false });
  });

  it("rejects a delegated admin when the invited phone is not linked", async () => {
    const { service, prisma } = createService();
    prisma.businessAdmin.findFirst.mockResolvedValue(
      adminRecord("09120000000"),
    );
    prisma.userPhone.findUnique.mockResolvedValue({ userId: "someone-else" });

    await expect(
      service.resolve("user-1", "business-1", "POSTS_MANAGE"),
    ).rejects.toThrow();
  });
});

describe("BusinessAccessService.resolveAny", () => {
  it("accepts a delegated admin holding one of the requested permissions", async () => {
    const { service, prisma } = createService();
    prisma.businessAdmin.findFirst.mockResolvedValue(
      adminRecord("09121111111"),
    );
    prisma.userPhone.findUnique.mockResolvedValue(null);

    await expect(
      service.resolveAny("user-1", "business-1", [
        "SUBSCRIPTION_MANAGE",
        "POSTS_MANAGE",
      ]),
    ).resolves.toMatchObject({ isOwner: false });
  });

  it("rejects a delegated admin without any requested permission", async () => {
    const { service, prisma } = createService();
    prisma.businessAdmin.findFirst.mockResolvedValue(
      adminRecord("09121111111"),
    );
    prisma.userPhone.findUnique.mockResolvedValue(null);

    await expect(
      service.resolveAny("user-1", "business-1", [
        "SUBSCRIPTION_MANAGE",
        "BOOSTS_MANAGE",
      ]),
    ).rejects.toThrow();
  });
});
