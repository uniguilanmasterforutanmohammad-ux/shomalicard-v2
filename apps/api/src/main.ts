import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { TransformInterceptor } from "./common/interceptors/transform.interceptor";
import { createSecurityMiddleware } from "./common/security/security.middleware";
import { createAuditLogMiddleware } from "./modules/audit-log/audit-log.middleware";
import { AuditLogService } from "./modules/audit-log/audit-log.service";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Needed to verify HMAC signatures on inbound delivery webhooks.
    rawBody: true,
  });
  const config = app.get(ConfigService);

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.setGlobalPrefix("api");
  app.use(createAuditLogMiddleware(app.get(AuditLogService)));
  app.use(createSecurityMiddleware(config));
  app.enableCors({
    origin: config.get<string[]>("auth.appOrigins") ?? false,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  const port = config.get<number>("port", 4000);
  await app.listen(port);
}

void bootstrap();
