import { Injectable } from "@nestjs/common";
import { RedisService } from "../redis/redis.service";

export interface RefreshRecord {
  userId: string;
  hash: string;
  sid?: string;
  createdAt?: string;
  lastUsedAt?: string;
  ip?: string | null;
  userAgent?: string | null;
}

export interface SessionContext {
  sid?: string;
  createdAt?: string;
  ip?: string | null;
  userAgent?: string | null;
}

export interface SessionInfo {
  sid: string;
  createdAt: string;
  lastUsedAt: string;
  ip: string | null;
  userAgent: string | null;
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
    context: SessionContext = {},
  ): Promise<void> {
    const now = new Date().toISOString();
    const record: RefreshRecord = {
      userId,
      hash,
      sid: context.sid ?? jti,
      createdAt: context.createdAt ?? now,
      lastUsedAt: now,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    };
    await this.redis.set(
      this.refreshKey(jti),
      JSON.stringify(record),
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

  async listSessions(userId: string): Promise<SessionInfo[]> {
    const jtis = await this.redis.smembers(this.userRefreshKey(userId));
    const sessions: SessionInfo[] = [];
    for (const jti of jtis) {
      const record = await this.getRefresh(jti);
      if (!record) {
        await this.redis.srem(this.userRefreshKey(userId), jti);
        continue;
      }
      const fallback = new Date().toISOString();
      sessions.push({
        sid: record.sid ?? jti,
        createdAt: record.createdAt ?? record.lastUsedAt ?? fallback,
        lastUsedAt: record.lastUsedAt ?? record.createdAt ?? fallback,
        ip: record.ip ?? null,
        userAgent: record.userAgent ?? null,
      });
    }
    return sessions.sort((a, b) => {
      const byUsed = b.lastUsedAt.localeCompare(a.lastUsedAt);
      return byUsed !== 0 ? byUsed : b.createdAt.localeCompare(a.createdAt);
    });
  }

  async hasSession(userId: string, sid: string): Promise<boolean> {
    const jtis = await this.redis.smembers(this.userRefreshKey(userId));
    for (const jti of jtis) {
      const record = await this.getRefresh(jti);
      if (!record) {
        await this.redis.srem(this.userRefreshKey(userId), jti);
        continue;
      }
      if ((record.sid ?? jti) === sid) {
        return true;
      }
    }
    return false;
  }

  async revokeSession(userId: string, sid: string): Promise<boolean> {
    const jtis = await this.redis.smembers(this.userRefreshKey(userId));
    let removed = false;
    for (const jti of jtis) {
      const record = await this.getRefresh(jti);
      if (!record) {
        await this.redis.srem(this.userRefreshKey(userId), jti);
        continue;
      }
      if ((record.sid ?? jti) === sid) {
        await this.removeRefresh(userId, jti);
        removed = true;
      }
    }
    return removed;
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
