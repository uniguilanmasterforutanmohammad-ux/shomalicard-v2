import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";

@Controller("seo")
export class SeoController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("sitemap")
  async sitemap() {
    const [businesses, categories, cities] = await Promise.all([
      this.prisma.business.findMany({
        where: { deletedAt: null, status: "ACTIVE" },
        select: {
          id: true,
          slug: true,
          publicCode: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      }),
      this.prisma.category.findMany({
        select: { slug: true, updatedAt: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      this.prisma.city.findMany({
        where: { isActive: true },
        select: { slug: true, updatedAt: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);
    return { businesses, categories, cities };
  }
}
