/// <reference types="jest" />

jest.mock("@nestjs/common", () => ({
  Controller: () => () => undefined,
  Get: () => () => undefined,
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

import type { PrismaService } from "../../common/prisma/prisma.service";
import { SeoController } from "./seo.controller";

function createPrismaMock() {
  return {
    business: { findMany: jest.fn().mockResolvedValue([]) },
    category: { findMany: jest.fn().mockResolvedValue([]) },
    city: { findMany: jest.fn().mockResolvedValue([]) },
    businessPost: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe("SeoController", () => {
  it("serves the sitemap from a short-lived cache instead of re-querying", async () => {
    const prisma = createPrismaMock();
    const controller = new SeoController(prisma as unknown as PrismaService);

    await controller.sitemap();
    await controller.sitemap();

    expect(prisma.business.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.businessPost.findMany).toHaveBeenCalledTimes(1);
  });
});
