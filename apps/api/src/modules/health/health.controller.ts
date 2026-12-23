import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { RedisService } from "../../common/redis/redis.service";

@Controller("health")
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async check(): Promise<{
    status: string;
    db: boolean;
    cache: boolean;
    uptime: number;
  }> {
    const db = await this.prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);
    const cache = await this.redis.client
      .ping()
      .then(() => true)
      .catch(() => false);

    return {
      status: db && cache ? "ok" : "degraded",
      db,
      cache,
      uptime: Math.round(process.uptime()),
    };
  }
}
