import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  readonly client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis(config.getOrThrow<string>("redisUrl"), {
      maxRetriesPerRequest: 3,
    });
    this.client.on("error", (error: Error) =>
      this.logger.error(error.message),
    );
  }

  get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  /**
   * Atomically reads and deletes a key (Redis GETDEL). Used for one-time
   * WebAuthn challenges so two concurrent requests cannot consume the same
   * challenge twice.
   */
  getDel(key: string): Promise<string | null> {
    return this.client.getdel(key);
  }

  /**
   * Runs a Lua script atomically on the Redis server. Keys and arguments are
   * passed separately so callers never concatenate untrusted values into code.
   */
  eval<T = unknown>(
    script: string,
    keys: string[],
    args: string[],
  ): Promise<T> {
    return this.client.eval(
      script,
      keys.length,
      ...keys,
      ...args,
    ) as Promise<T>;
  }

  set(key: string, value: string, ttlSeconds?: number): Promise<unknown> {
    return ttlSeconds
      ? this.client.set(key, value, "EX", ttlSeconds)
      : this.client.set(key, value);
  }

  delete(key: string): Promise<number> {
    return this.client.del(key);
  }

  incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  expire(key: string, ttlSeconds: number): Promise<number> {
    return this.client.expire(key, ttlSeconds);
  }

  sadd(key: string, member: string): Promise<number> {
    return this.client.sadd(key, member);
  }

  srem(key: string, member: string): Promise<number> {
    return this.client.srem(key, member);
  }

  smembers(key: string): Promise<string[]> {
    return this.client.smembers(key);
  }

  ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }
}
