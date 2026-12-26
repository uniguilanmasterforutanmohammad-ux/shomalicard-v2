import { Global, Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { AuditLogAdminController } from "./audit-log-admin.controller";
import { AuditLogInterceptor } from "./audit-log.interceptor";
import { AuditLogService } from "./audit-log.service";

@Global()
@Module({
  controllers: [AuditLogAdminController],
  providers: [
    AuditLogService,
    { provide: APP_INTERCEPTOR, useClass: AuditLogInterceptor },
  ],
  exports: [AuditLogService],
})
export class AuditLogModule {}
