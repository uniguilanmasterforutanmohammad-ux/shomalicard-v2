import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";

@Controller("seo")
export class SeoController {
  // `GET /api/seo/sitemap` is public and reads the whole catalog on every hit;
  // a short TTL cache removes the trivial DB-amplification vector (SEC-02).
  private static readonly CACHE_TTL_MS = 10 * 60 * 1000;
  private cache: { expiresAt: number; data: unknown } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  @Get("sitemap")
  async sitemap() {
    if (this.cache && this.cache.expiresAt > Date.now()) {
      return this.cache.data;
    }
    const [businesses, categories, cities, posts] = await Promise.all([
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
      this.prisma.businessPost.findMany({
        where: {
          status: "APPROVED",
          deletedAt: null,
          business: { deletedAt: null, status: "ACTIVE" },
        },
        select: { id: true, updatedAt: true, publishedAt: true },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 5000,
      }),
    ]);
    const data = { businesses, categories, cities, posts };
    this.cache = {
      expiresAt: Date.now() + SeoController.CACHE_TTL_MS,
      data,
    };
    return data;
  }
}
