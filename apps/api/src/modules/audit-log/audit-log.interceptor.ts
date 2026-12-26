import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { Observable, tap } from "rxjs";
import type { AuthUser } from "../../common/decorators/current-user.decorator";
import { AuditLogCategory } from "../../generated/prisma/client";
import { describeHttpRequest } from "./audit-log.catalog";
import { AuditLogService } from "./audit-log.service";

type AuditRequest = Request & { user?: AuthUser };

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(private readonly auditLog: AuditLogService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle();
    }
    const http = context.switchToHttp();
    const req = http.getRequest<AuditRequest>();
    const res = http.getResponse<Response>();
    const path = (req.originalUrl ?? req.url ?? "").split("?")[0];
    if (path === "/api/health" || path.startsWith("/api/health/")) {
      return next.handle();
    }

    const startedAt = Date.now();
    const method = req.method;
    const forwarded = req.headers["x-forwarded-for"];
    const ip =
      req.ip ??
      (Array.isArray(forwarded)
        ? forwarded[0]
        : typeof forwarded === "string"
          ? forwarded.split(",")[0]?.trim()
          : null) ??
      null;
    const userAgent =
      typeof req.headers["user-agent"] === "string"
        ? req.headers["user-agent"]
        : null;

    const log = (statusCode: number) => {
      const durationMs = Date.now() - startedAt;
      void this.auditLog.record({
        category: AuditLogCategory.REQUEST,
        action: `${method} ${path}`,
        summary: describeHttpRequest(method, path, statusCode),
        actorId: req.user?.sub ?? null,
        actorRole: req.user?.role ?? null,
        actorLabel: req.user?.name || req.user?.email || req.user?.sub || null,
        method,
        path,
        statusCode,
        durationMs,
        ip,
        userAgent,
      });
    };

    return next.handle().pipe(
      tap({
        next: () => log(res.statusCode ?? 200),
        error: (error: unknown) =>
          log(error instanceof HttpException ? error.getStatus() : 500),
      }),
    );
  }
}
