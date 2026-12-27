/// <reference types="jest" />

jest.mock("@nestjs/common", () => ({
  Injectable: () => () => undefined,
  Logger: class Logger {
    log() {}
    warn() {}
    error() {}
  },
}));

jest.mock("../redis/redis.service", () => ({
  RedisService: class RedisService {},
}));

import type { RedisService } from "../redis/redis.service";
import { SessionStore } from "./session.store";

function createStore() {
  const values = new Map<string, string>();
  const sets = new Map<string, Set<string>>();
  const redis = {
    get: jest.fn(async (key: string) => values.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
      return "OK";
    }),
    delete: jest.fn(async (key: string) => {
      const existed = values.delete(key);
      sets.delete(key);
      return existed ? 1 : 0;
    }),
    sadd: jest.fn(async (key: string, member: string) => {
      const set = sets.get(key) ?? new Set<string>();
      set.add(member);
      sets.set(key, set);
      return 1;
    }),
    srem: jest.fn(async (key: string, member: string) => {
      sets.get(key)?.delete(member);
      return 1;
    }),
    smembers: jest.fn(async (key: string) => [
      ...(sets.get(key) ?? new Set<string>()),
    ]),
    expire: jest.fn(async () => 1),
  };
  const store = new SessionStore(redis as unknown as RedisService);
  return { store, redis };
}

describe("SessionStore", () => {
  it("stores metadata and lists sessions newest first", async () => {
    const { store } = createStore();
    await store.saveRefresh("user-1", "jti-1", "hash-1", 3600, {
      sid: "sid-1",
      createdAt: "2026-01-01T00:00:00.000Z",
      ip: "1.1.1.1",
      userAgent: "UA-1",
    });
    await store.saveRefresh("user-1", "jti-2", "hash-2", 3600, {
      sid: "sid-2",
      createdAt: "2026-01-02T00:00:00.000Z",
      ip: "2.2.2.2",
      userAgent: "UA-2",
    });

    const sessions = await store.listSessions("user-1");
    expect(sessions).toHaveLength(2);
    expect(sessions.map((item) => item.sid)).toEqual(["sid-2", "sid-1"]);
    expect(sessions[1]).toMatchObject({
      sid: "sid-1",
      ip: "1.1.1.1",
      userAgent: "UA-1",
    });
  });

  it("revokes only the requested session and keeps the rest", async () => {
    const { store } = createStore();
    await store.saveRefresh("user-1", "jti-1", "hash-1", 3600, { sid: "sid-1" });
    await store.saveRefresh("user-1", "jti-2", "hash-2", 3600, { sid: "sid-2" });

    expect(await store.hasSession("user-1", "sid-1")).toBe(true);
    expect(await store.revokeSession("user-1", "sid-1")).toBe(true);
    expect(await store.hasSession("user-1", "sid-1")).toBe(false);
    expect(await store.hasSession("user-1", "sid-2")).toBe(true);
    expect(await store.listSessions("user-1")).toHaveLength(1);
  });

  it("revokes every session for a user", async () => {
    const { store } = createStore();
    await store.saveRefresh("user-1", "jti-1", "hash-1", 3600, { sid: "sid-1" });
    await store.saveRefresh("user-1", "jti-2", "hash-2", 3600, { sid: "sid-2" });

    await store.revokeAll("user-1");

    expect(await store.listSessions("user-1")).toHaveLength(0);
    expect(await store.hasSession("user-1", "sid-1")).toBe(false);
  });
});
