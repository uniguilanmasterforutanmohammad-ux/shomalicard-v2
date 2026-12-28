# راهنمای استک (Stack Playbook) — قابل استفاده در پروژه‌های دیگر

این سند برای **ایجنت** نوشته شده تا با خواندنش بتواند همین معماری را روی یک
پروژهٔ جدید بالا بیاورد، بدون این‌که لازم باشد کد این مخزن را کپی کند. مکمل
`docs/otp-auth-integration.md` است: آن سند «جریان ورود/ثبت‌نام» را می‌گوید،
این سند «بقیهٔ استک» را.

> ⚠️ هیچ مقدار محرمانه‌ای در این سند نیست. همهٔ کلیدها فقط **نام** شده‌اند و
> مقدارشان در `.env` می‌نشیند.

---

## ۱) اجزای استک (نسخه‌های واقعی این پروژه)

| لایه | انتخاب | نسخه |
|---|---|---|
| Runtime | Node.js | 24 (alpine) |
| API | NestJS | 12 |
| ORM | Prisma + `@prisma/adapter-pg` | 7.10 |
| DB | PostgreSQL | 17 |
| Cache/Queue | Redis (`ioredis`) | 7 / 6 |
| Auth | `@nestjs/jwt` + `passport-jwt` + کوکی HttpOnly | — |
| اعتبارسنجی | `class-validator` + `class-transformer` | 0.15 / 0.5 |
| فایل | MinIO (S3-compatible) | latest |
| ایمیل | `nodemailer` (SMTP چابکان) | 10 |
| وب | Next.js App Router + React | 16.5 / 19.3 |
| استایل | Tailwind CSS | 4.3 |
| نقشه | Leaflet + OSM | 1.9 |
| زبان | TypeScript | 6.0 |
| استقرار | Docker Compose + Nginx + CDN | — |

---

## ۲) ساختار مخزن

```
.
├─ apps/
│  ├─ api/                 # NestJS
│  │  ├─ prisma/           # schema.prisma + seed.ts
│  │  ├─ src/
│  │  │  ├─ main.ts        # bootstrap
│  │  │  ├─ app.module.ts  # فقط wiring
│  │  │  ├─ config/        # configuration.ts (تنها منبع env)
│  │  │  ├─ common/        # زیرساخت مشترک (نه دامنه)
│  │  │  │  ├─ auth/ crypto/ mail/ prisma/ redis/ security/ storage/
│  │  │  │  ├─ decorators/ filters/ guards/ interceptors/ utils/
│  │  │  └─ modules/       # هر دامنه یک پوشه
│  │  └─ Dockerfile
│  └─ web/                 # Next.js
│     ├─ src/app/          # مسیرها (App Router)
│     ├─ src/components/   # کامپوننت‌ها (ui/ و feature/)
│     └─ src/lib/          # api.ts و helperها
├─ docs/                   # مستندات as-built + playbookها
├─ infra/                  # nginx و فایل‌های استقرار
├─ scripts/deploy.sh
├─ docker-compose.yml          # توسعه
├─ docker-compose.build.yml    # بیلد ایمیج‌ها
└─ docker-compose.prod.yml     # پروداکشن
```

قاعده: `common/` هیچ‌وقت به `modules/` وابسته نمی‌شود؛ فقط برعکس.

---

## ۳) قراردادهای بک‌اند (NestJS)

### ۳-۱) ترتیب bootstrap (`main.ts`)

این ترتیب مهم است؛ جابه‌جایی‌اش باگ امنیتی یا قراردادی می‌سازد:

```ts
const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  rawBody: true, // برای تأیید امضای وبهوک‌های ورودی
});
const config = app.get(ConfigService);

app.set("trust proxy", 1);            // IP واقعی پشت Nginx/CDN
app.setGlobalPrefix("api");           // همهٔ مسیرها زیر /api
app.use(createSecurityMiddleware(config)); // هدرها + CSRF
app.enableCors({ origin: config.get("auth.appOrigins"), credentials: true });
app.useGlobalPipes(new ValidationPipe({
  whitelist: true, transform: true, forbidNonWhitelisted: true,
}));
app.useGlobalFilters(new HttpExceptionFilter());
app.useGlobalInterceptors(new TransformInterceptor());
await app.listen(config.get("port", 4000));
```

### ۳-۲) پیکربندی: یک نقطهٔ ورود

- تمام `process.env` **فقط** در `config/configuration.ts` خوانده می‌شود و به
  شکل یک آبجکت تایپ‌شده برمی‌گردد (`AppConfig`).
- بقیهٔ کد فقط `config.get<T>("namespace.key")` می‌زند؛ هیچ `process.env`
  پراکنده‌ای در سرویس‌ها نباشد.
- `ConfigModule.forRoot({ isGlobal: true, cache: true, load: [configuration] })`.
- برای هر کلید جدید: هم `configuration.ts`، هم `.env.example`، هم
  `docker-compose.prod.yml` باید به‌روز شود (بخش ۱۳ را ببینید).

### ۳-۳) قرارداد پاسخ و خطا

موفق (با `TransformInterceptor`):

```json
{ "success": true, "data": { } }
```

خطا (با `HttpExceptionFilter`):

```json
{
  "success": false,
  "statusCode": 400,
  "path": "/api/store/orders",
  "timestamp": "2026-12-13T00:00:00.000Z",
  "error": { "message": "پیام فارسی", "code": "اختیاری" }
}
```

- پیام خطا برای کاربر **فارسی و عملیاتی** است، نه متن خام upstream.
- خطای سرویس بیرونی به `502` و خطای محدودیت نرخ به `429` نگاشت می‌شود؛
  `500` فقط برای باگ واقعی.
- کد ماشین‌خوان (`code`) را برای خطاهایی بگذارید که کلاینت باید روی آن تصمیم
  بگیرد (مثل `INSUFFICIENT_WALLET`).

### ۳-۴) DTO و اعتبارسنجی

- هر ورودی یک DTO با `class-validator` دارد؛ `whitelist` + `forbidNonWhitelisted`
  یعنی فیلد ناشناس باعث `400` می‌شود.
- تبدیل نوع با `@Type(() => Number)` برای query/body عددی.
- پیام‌های `message` فارسی نوشته می‌شوند تا مستقیم به کاربر نشان داده شوند.
- نرمال‌سازی ورودی (شماره، ایمیل) در `common/utils` به‌صورت تابع خالص، تا هم
  API و هم تست‌ها از یک منطق استفاده کنند.

### ۳-۵) ماژول‌ها و لایه‌بندی

```
modules/<domain>/
  <domain>.module.ts
  <domain>.controller.ts      # فقط HTTP: اعتبارسنجی، فراخوانی سرویس
  <domain>.service.ts         # منطق دامنه
  dto/*.dto.ts
```

- کنترلر تزریق دیتابیس ندارد؛ فقط سرویس.
- سرویس مالک قواعد است؛ اگر سرویس دیگری لازم است، از طریق DI تزریق شود نه
  import مستقیم.
- ماژول‌های زیرساختی (`PrismaModule`, `RedisModule`, `StorageModule`,
  `MailModule`, `SecretCryptoModule`, `SessionModule`) `@Global()` هستند.

### ۳-۶) سرویس‌های مشترک

| سرویس | کار |
|---|---|
| `PrismaService` | `PrismaClient` با `PrismaPg` adapter؛ `$connect` در `onModuleInit` |
| `RedisService` | `get/set/incr/expire/sadd/...` روی یک کلاینت مشترک |
| `StorageService` | آپلود به MinIO + ساخت باکت در استارتاپ (خطای MinIO نباید boot را بشکند) |
| `MailService` | `nodemailer` با `MAIL_*` |
| `SecretCryptoService` | AES-256-GCM برای سکرت‌های شخص‌ثالث (`SECRETS_KEY`) |
| `SessionStore` | نگهداری refresh/block در Redis |

### ۳-۷) گاردها و دکوریتورها

- `JwtAuthGuard` روی کنترلرهای خصوصی؛ `@Public()` برای مسیرهای باز.
- `RolesGuard` + `@Roles("ADMIN")` برای مسیرهای مدیریتی.
- `@CurrentUser()` برای دسترسی تایپ‌شده به کاربر.
- گارد/دکوریتور جدید فقط وقتی اضافه شود که واقعاً چند ماژول از آن استفاده
  می‌کنند؛ وگرنه منطق در سرویس بماند.

### ۳-۸) صفحه‌بندی و فیلتر

- ورودی: `page`, `limit` (با سقف سخت‌گیرانه، مثلاً ۱۰۰).
- خروجی: `{ items, total, page, limit }` (کلید `meta` هم قابل قبول است، اما در
  یک پروژه یک شکل را انتخاب و ثابت نگه دارید).

---

## ۴) امنیت پایه

این‌ها در `common/security/security.middleware.ts` اعمال می‌شوند و برای هر
پروژهٔ جدید باید عیناً تکرار شوند:

- هدرها: `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`,
  `Cross-Origin-Resource-Policy`, `Cache-Control: no-store`.
- صفحه‌های HTML (خارج از API) همین هدرها را در لبه (Nginx) می‌گیرند — با این
  تفاوت که `Permissions-Policy` باید `geolocation=(self)` باشد اگر سایت از
  موقعیت‌یابی مرورگر استفاده می‌کند. `X-Powered-By` را در Express
  (`app.disable("x-powered-by")`) و Next.js (`poweredByHeader: false`) خاموش و
  در Nginx با `proxy_hide_header X-Powered-By` هم پنهان کنید؛ `server_tokens off`
  نسخهٔ Nginx را پنهان می‌کند.
- CSP برای HTML: در Next.js App Router از CSP مبتنی بر nonce استفاده کنید
  (`apps/web/src/proxy.ts`؛ `script-src 'self' 'nonce-…' 'strict-dynamic'`،
  بدون `'unsafe-inline'`) و هدر CSP را در Nginx ست نکنید تا دو سیاست تداخل
  نکنند. توجه: nonce رندر پویا می‌خواهد (صفحه‌های استاتیک nonce نمی‌گیرند).
- CSRF double-submit: کوکی `sc_csrf` (غیر HttpOnly) + هدر `x-csrf-token` برای
  همهٔ متدهای تغییردهنده.
- Origin allowlist: اگر `Origin` ارسال شد و در `APP_ORIGIN` نبود → `403`.
- معافیت CSRF فقط برای مسیرهایی که با **امضای HMAC** احراز هویت می‌شوند
  (`/api/store/delivery/webhook/`) — هرگز برای مسیرهای نشست‌دار.
- CSP برای HTML در لبه (`Content-Security-Policy` با `object-src 'none'` /
  `base-uri 'self'` / `frame-ancestors 'none'`).
- محدودیت نرخ لبه (`limit_req`) برای `/api/**` و `/api/auth/**`.
- آبجکت‌استوری عمومی (MinIO): چون شیءها بدون امضا سرو می‌شوند، در لبه فقط
  مسیرهای تصویری allowlist شوند، متد غیر `GET/HEAD` مسدود و `nosniff` +
  `Content-Security-Policy: default-src 'none'; sandbox` روی پاسخ شیء ست شود.
- کوکی‌ها: `HttpOnly` + `Secure` (در پروداکشن) + `SameSite=Lax`؛ هیچ توکنی در
  `localStorage` نباشد.
- `trust proxy` + `set_real_ip_from` در Nginx تا rate limit روی IP واقعی کار
  کند.

جزئیات کامل جریان ورود: `docs/otp-auth-integration.md` و وضعیت as-built:
`docs/auth-security.md`.

مرز اعتماد `X-Forwarded-For` را دقیق تعیین کنید: پشت CDN فقط به شبکهٔ داخلی
یا محدودهٔ رسمی تأییدشدهٔ CDN اعتماد کنید (یافتهٔ واقعی SEC-11 و روش اصلاح آن
در `docs/security-hardening.md`). مرجع واحد امنیتی پلتفرم (فرانت، بک‌اند،
لبه، داده، سرور، آزمون‌ها و ریسک‌های پذیرفته‌شده):
**`docs/security-hardening.md`**.

---

## ۵) لایهٔ داده (Prisma 7)

- کلاینت به `src/generated/prisma` تولید می‌شود (نه `node_modules`).
- اتصال با `@prisma/adapter-pg` و `connectionString` از config.
- نام‌گذاری: مدل‌ها `PascalCase`، فیلدها `camelCase`، جدول‌های خاص با
  `@@map("snake_case")`.
- هر جدول `id` (cuid/uuid)، `createdAt`، `updatedAt` دارد؛ حذف نرم با
  `deletedAt` وقتی تاریخچه مهم است.
- ایندکس روی فیلدهای فیلتر/جست‌وجوی واقعی، نه همه‌چیز.
- **مهاجرت:** این پروژه در بوت `prisma db push` می‌زند (سریع، برای فاز
  توسعه). برای پروژهٔ جدید با دادهٔ واقعی، از `prisma migrate deploy` استفاده
  کنید و `db push` را از `CMD` بردارید.

---

## ۶) فرانت‌اند (Next.js 16)

- `output: "standalone"` + کپی `.next/static` و `public` در ایمیج.
- پروکسی `/api` به API:

```ts
async rewrites() {
  const apiUrl = process.env.API_URL ?? "http://localhost:4000";
  return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
}
```

  `API_URL` در زمان **بیلد** خوانده می‌شود؛ پس در Dockerfile آرگومان بیلد
  بگذارید (`--build-arg API_URL=http://api:4000`).
- همهٔ درخواست‌ها از یک wrapper (`lib/api.ts`) رد شوند که:
  1. `credentials: "include"` می‌گذارد،
  2. برای متدهای تغییردهنده توکن CSRF را از کوکی می‌خواند و هدر می‌زند،
  3. روی `401` یک‌بار `refresh` می‌زند و درخواست را تکرار می‌کند،
  4. `{success,data}` را باز می‌کند و خطا را به `ApiError` با پیام فارسی
     تبدیل می‌کند.
- RTL و فونت فارسی در `app/layout.tsx`؛ متن‌های UI فارسی و راست‌چین.
- کامپوننت‌ها: `components/ui/*` عمومی، `components/<feature>/*` دامنه‌ای.

---

## ۷) فایل و آبجکت (MinIO)

- باکت در استارتاپ ساخته می‌شود؛ خطای MinIO فقط warn است.
- آپلود از API (`POST /api/uploads`) با `FileInterceptor`، سقف حجم و allowlist
  MIME؛ نام فایل تصادفی (`randomUUID`) و پسوند از MIME.
- URL عمومی از `MINIO_PUBLIC_URL` ساخته می‌شود و Nginx مسیر `/minio/` را به
  سرویس MinIO پروکسی می‌کند.

---

## ۸) کارهای دوره‌ای (بدون صف جداگانه)

الگوی این پروژه: یک سرویس با `onModuleInit` و `setInterval`، به‌همراه یک
پرچم `running` برای جلوگیری از همپوشانی:

```ts
onModuleInit() {
  setInterval(() => void this.tick(), 5 * 60_000).unref();
}
private async tick() {
  if (this.running) return;
  this.running = true;
  try { /* کار */ } finally { this.running = false; }
}
```

برای بار سنگین یا چند-نمونه‌ای (multi-replica) به صف واقعی (BullMQ) مهاجرت
کنید؛ `setInterval` فقط برای تک‌نمونهٔ کوچک مناسب است.

---

## ۹) استقرار

### ۹-۱) ایمیج‌ها

- API: multi-stage (`deps → build → runner`)، `npm ci/install` + `prisma generate`
  در بیلد، اجرای `node dist/main.js`.
- Web: `deps → build → runner` با `output: standalone`.
- هر دو روی `node:24-alpine`.

### ۹-۲) compose پروداکشن

- `mem_limit` برای هر سرویس، `logging` با `max-size/max-file`،
  `healthcheck` برای postgres/redis/minio.
- API فقط `expose` می‌شود (نه `ports`)؛ ترافیک از Nginx می‌آید.
- `depends_on` با `condition: service_healthy`.
- **همهٔ متغیرهای محیطی باید صریح در `environment:` لیست شوند.** این پروژه
  `env_file` ندارد؛ اگر کلیدی را در `.env` بگذارید ولی در compose ننویسید،
  کانتینر آن را نمی‌بیند (این یک بار باعث باگ واقعی شد).

### ۹-۳) Nginx + CDN

- `location /api/` → upstream API، `location /` → upstream Web،
  `location /minio/` → MinIO، `location /netdata/` با basic-auth.
- `set_real_ip_from` محدودهٔ CDN + `real_ip_header X-Forwarded-For` تا IP واقعی
  برای rate limit و لاگ درست باشد.
- `client_max_body_size` را با سقف آپلود هم‌تراز کنید.

### ۹-۴) استقرار سریع (بدون registry)

```bash
docker build -q -t app-api:latest apps/api
docker build -q -t app-web:latest --build-arg API_URL=http://api:4000 apps/web
docker save app-api:latest app-web:latest | zstd -3 -T0 \
  | ssh root@SERVER 'zstd -d -T0 | docker load'
ssh root@SERVER 'cd /var/www/app && docker compose -f docker-compose.prod.yml \
  up -d --no-build api web'
```

- اگر آپلود لینک کند، به‌جای pipe، `docker save -o` + `scp` + `docker load -i`
  کنید (pipe در شبکهٔ کند می‌تواند بی‌صدا معلق بماند).
- بعد از recreate، Nginx چند ثانیه `502` می‌دهد تا upstream بالا بیاید؛ با
  `curl` تا `200` صبر کنید.
- اسکریپت آماده: `scripts/deploy.sh`.

### ۹-۵) مشاهده‌پذیری

- `GET /api/health` → `{ status, db, cache, uptime }`.
- Netdata به‌عنوان سرویس compose با basic-auth روی `/netdata/` (منابع زندهٔ
  سرور: CPU/RAM/Disk/Network/Containers).

---

## ۱۰) متغیرهای محیطی (فقط نام‌ها)

| گروه | کلیدها |
|---|---|
| عمومی | `NODE_ENV`, `API_PORT`, `APP_ORIGIN`, `PUBLIC_BASE_URL` |
| DB/Redis | `POSTGRES_*`, `DATABASE_URL`, `REDIS_URL` |
| JWT/نشست | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_SECONDS`, `AUTH_COOKIE_SECURE`, `AUTH_COOKIE_DOMAIN` |
| OTP | `OTP_PEPPER`, `OTP_DEV_MODE`, `OTP_REQUEST_*`, `OTP_VERIFY_IP_LIMIT`, `OTP_RATE_WINDOW_SECONDS` |
| پیامک/بله/ایمیل | `MELIPAYAMAK_OTP_URL`, `MELIPAYAMAK_OTP_WITH`, `MELIPAYAMAK_SHARED_URL`, `SMS_TIMEOUT_MS`, `SMS_SEND_URL`, `SMS_SEND_TOKEN`, `SMS_FROM`, `BALE_*`, `MAIL_*` |
| سکرت‌ها | `SECRETS_KEY` |
| فایل | `MINIO_*` |
| یکپارچه‌سازی | `RAHYAB_BASE_URL`, `RAHYAB_PARTNER_URL`, `RAHYAB_PARTNER_KEY` |
| وب | `NEXT_PUBLIC_API_URL`, `API_URL` (زمان بیلد) |

قاعده: هر کلید جدید در سه جا اضافه شود — `config/configuration.ts`,
`.env.example`, `docker-compose.prod.yml`.

---

## ۱۱) دستورات توسعه، تست و لینت

```bash
npm run dev            # api + web با هم
npm run dev:api        # فقط API (watch)
npm run dev:web        # فقط Web
npm run build          # بیلد هر دو
npm run lint           # eslint هر دو (max-warnings=0)
npm run test           # jest (API)
npm run db:generate    # prisma generate
npm run db:migrate     # prisma migrate dev
npm run infra:up       # postgres + redis + minio
```

قبل از هر commit: `npm run lint` و اگر بیلد را دست زدید `npm run build`.

---

## ۱۲) چک‌لیست راه‌اندازی پروژهٔ جدید

1. `apps/api` و `apps/web` را از همین ساختار بسازید (نه از صفر).
2. `config/configuration.ts` را با کلیدهای پروژهٔ جدید بازنویسی کنید.
3. `docker-compose.prod.yml` را کامل کنید (هر env صریح، mem_limit، logging،
   healthcheck).
4. `main.ts` را با همان ترتیب bootstrap بگذارید.
5. `security.middleware.ts` + `HttpExceptionFilter` + `TransformInterceptor` را
   عیناً بردارید.
6. Prisma schema را بنویسید؛ `prisma generate`؛ در پروداکشن `migrate deploy`.
7. جریان احراز هویت را طبق `docs/otp-auth-integration.md` پیاده کنید.
8. `lib/api.ts` (CSRF + refresh + envelope) را در وب بسازید.
9. Nginx (api/web/minio/netdata + real IP) و CDN را تنظیم کنید.
10. `GET /api/health` و یک صفحهٔ ساده را تا سبز شدن تست کنید.
11. `docs/auth-security.md` و `docs/auth-changelog.md` را از روز اول داشته
    باشید.

---

## ۱۳) خطاهای رایج (که واقعاً اتفاق افتاده‌اند)

| نشانه | علت | راه‌حل |
|---|---|---|
| متغیر env در کانتینر نیست | در `.env` هست ولی در `environment:` compose نیست | کلید را صریح در compose اضافه کن |
| بعد از deploy `502` | Nginx قبل از بالا آمدن API درخواست می‌دهد | چند ثانیه صبر/`curl` تا `200` |
| `prisma: command not found` | `prisma generate` در بیلد انجام نشده | مرحلهٔ `deps/build` را چک کن |
| تصاویر/استایل وب ۴۰۴ | `.next/static` و `public` در ایمیج runner کپی نشده | Dockerfile را کامل کن |
| CSRF همهٔ درخواست‌ها را ۴۰۳ می‌کند | کوکی `sc_csrf` خوانده نمی‌شود یا هدر ست نشده | wrapper واحد `lib/api.ts` |
| وبهوک ۴۰۳ می‌گیرد | مسیر وبهوک در `CSRF_EXEMPT_PREFIXES` نیست | مسیر امضاشده را معاف کن |
| امضای وبهوک همیشه غلط | بدنهٔ re-serialize شده به‌جای raw | `rawBody: true` و امضا روی رشتهٔ خام |
| rate limit روی IP اشتباه | پشت CDN بدون `trust proxy`/`real_ip` | `trust proxy` + `set_real_ip_from` |
| انتقال ایمیج معلق می‌ماند | pipe روی لینک کند | `docker save -o` + `scp` + `docker load -i` |
| سکرت‌های ذخیره‌شده خوانده نمی‌شوند | `SECRETS_KEY` عوض شده | کلید را پشتیبان بگیر و ثابت نگه دار |

---

## ۱۴) نگهداری این سند

- هر تغییر در bootstrap، امنیت، استقرار یا قرارداد پاسخ/خطا باید در همین سند
  هم منعکس شود.
- تغییرات مرتبط با احراز هویت علاوه بر این سند، `docs/auth-security.md` و
  `docs/auth-changelog.md` و `docs/otp-auth-integration.md` را هم به‌روز
  می‌کند (قانون `AGENTS.md`).
