import type { NextFunction, Request, Response } from "express";
import type { AuthUser } from "../../common/decorators/current-user.decorator";
import { AuditLogCategory } from "../../generated/prisma/client";
import { describeHttpRequest } from "./audit-log.catalog";
import { AuditLogService } from "./audit-log.service";

type AuditRequest = Request & { user?: AuthUser };

function resolveIp(req: AuditRequest): string | null {
  const forwarded = req.headers["x-forwarded-for"];
  return (
    req.ip ??
    (Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === "string"
        ? forwarded.split(",")[0]?.trim()
        : null) ??
    null
  );
}

/**
 * Records every HTTP request after the response is finished. Registered as
 * global middleware (before guards) so even requests rejected by auth guards
 * (e.g. unauthenticated 401s) and unknown routes are captured.
 */
export function createAuditLogMiddleware(auditLog: AuditLogService) {
  return (req: AuditRequest, res: Response, next: NextFunction): void => {
    const path = (req.originalUrl ?? req.url ?? "").split("?")[0];
    if (path === "/api/health" || path.startsWith("/api/health/")) {
      return next();
    }

    const startedAt = Date.now();
    const method = req.method;
    const userAgent =
      typeof req.headers["user-agent"] === "string"
        ? req.headers["user-agent"]
        : null;

    res.on("finish", () => {
      const statusCode = res.statusCode ?? 200;
      void auditLog.record({
        category: AuditLogCategory.REQUEST,
        action: `${method} ${path}`,
        summary: describeHttpRequest(method, path, statusCode),
        actorId: req.user?.sub ?? null,
        actorRole: req.user?.role ?? null,
        actorLabel: req.user?.name || req.user?.email || req.user?.sub || null,
        method,
        path,
        statusCode,
        durationMs: Date.now() - startedAt,
        ip: resolveIp(req),
        userAgent,
      });
    });

    next();
  };
}
