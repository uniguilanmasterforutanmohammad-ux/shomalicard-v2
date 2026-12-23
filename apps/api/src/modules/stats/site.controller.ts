import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";

@Controller("site")
export class SiteController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("announcement")
  async announcement() {
    const now = new Date();
    const announcement = await this.prisma.siteAnnouncement.findFirst({
      where: {
        isActive: true,
        startsAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        message: true,
        link: true,
        startsAt: true,
        expiresAt: true,
      },
    });
    return announcement ?? null;
  }
}
