import { Injectable } from "@nestjs/common";
import { RedisService } from "../redis/redis.service";

export interface RefreshRecord {
  userId: string;
  hash: string;
}

const BLOCKED_TTL_SECONDS = 365 * 24 * 60 * 60;

/**
 * Single source of truth for session/refresh/block keys in Redis.
 * Keeps auth and admin modules from duplicating key naming.
 */
@Injectable()
export class SessionStore {
  constructor(private readonly redis: RedisService) {}

  private refreshKey(jti: string): string {
    return `refresh:${jti}`;
  }

  private userRefreshKey(userId: string): string {
    return `refresh:user:${userId}`;
  }

  private blockedKey(userId: string): string {
    return `user:blocked:${userId}`;
  }

  async saveRefresh(
    userId: string,
    jti: string,
    hash: string,
    ttlSeconds: number,
  ): Promise<void> {
    await this.redis.set(
      this.refreshKey(jti),
      JSON.stringify({ userId, hash } satisfies RefreshRecord),
      ttlSeconds,
    );
    await this.redis.sadd(this.userRefreshKey(userId), jti);
    await this.redis.expire(this.userRefreshKey(userId), ttlSeconds);
  }

  async getRefresh(jti: string): Promise<RefreshRecord | null> {
    const raw = await this.redis.get(this.refreshKey(jti));
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as RefreshRecord;
    } catch {
      return null;
    }
  }

  async removeRefresh(userId: string, jti: string): Promise<void> {
    await this.redis.delete(this.refreshKey(jti));
    await this.redis.srem(this.userRefreshKey(userId), jti);
  }

  async revokeAll(userId: string): Promise<void> {
    const jtis = await this.redis.smembers(this.userRefreshKey(userId));
    await Promise.all(jtis.map((jti) => this.redis.delete(this.refreshKey(jti))));
    await this.redis.delete(this.userRefreshKey(userId));
  }

  async markBlocked(userId: string): Promise<void> {
    await this.redis.set(this.blockedKey(userId), "1", BLOCKED_TTL_SECONDS);
  }

  async unmarkBlocked(userId: string): Promise<void> {
    await this.redis.delete(this.blockedKey(userId));
  }

  async isBlocked(userId: string): Promise<boolean> {
    return Boolean(await this.redis.get(this.blockedKey(userId)));
  }
}
