/// <reference types="jest" />

jest.mock("@nestjs/common", () => ({
  Injectable: () => () => undefined,
  Logger: class Logger {
    log() {}
    warn() {}
  },
}));

jest.mock("../../common/prisma/prisma.service", () => ({
  PrismaService: class PrismaService {},
}));

import type { NextFunction, Request, Response } from "express";
import { createAuditLogMiddleware } from "./audit-log.middleware";

function createResponse() {
  const listeners: Record<string, () => void> = {};
  const res = {
    statusCode: 200,
    on: jest.fn((event: string, handler: () => void) => {
      listeners[event] = handler;
    }),
  };
  return { res, emitFinish: () => listeners.finish?.() };
}

describe("createAuditLogMiddleware", () => {
  it("records a request when the response finishes", () => {
    const record = jest.fn().mockResolvedValue(undefined);
    const middleware = createAuditLogMiddleware({ record } as never);
    const { res, emitFinish } = createResponse();
    const req = {
      method: "GET",
      originalUrl: "/api/me/notifications?x=1",
      ip: "1.2.3.4",
      headers: { "user-agent": "jest" },
      user: { sub: "u1", role: "USER", name: "محمد" },
    } as unknown as Request;
    const next = jest.fn() as NextFunction;

    middleware(req as never, res as unknown as Response, next);
    expect(next).toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();

    emitFinish();
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        category: "REQUEST",
        action: "GET /api/me/notifications",
        path: "/api/me/notifications",
        actorId: "u1",
        statusCode: 200,
      }),
    );
  });

  it("skips health checks", () => {
    const record = jest.fn();
    const middleware = createAuditLogMiddleware({ record } as never);
    const { res, emitFinish } = createResponse();
    const req = {
      method: "GET",
      originalUrl: "/api/health",
      headers: {},
    } as unknown as Request;
    const next = jest.fn() as NextFunction;

    middleware(req as never, res as unknown as Response, next);
    emitFinish();

    expect(next).toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });
});
