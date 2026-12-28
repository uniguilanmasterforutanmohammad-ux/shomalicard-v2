# سند جامع امنیت پلتفرم — فرانت، بک‌اند، لبه، داده و سرور

تاریخ: ۲۰۲۶-۱۲-۲۷ · دامنه: `shomalicard.ir` (و محیط استقرار `95.38.186.227`)
· استک: NestJS 12 (Express 5) + Next.js 16.5.1 / React 19 + Postgres 17 + Redis 7 +
MinIO · مرجع یافته‌های کد: [`docs/security-review.md`](./security-review.md)

این سند، مرجع واحد امنیتی پلتفرم است: **همه‌ی** کنترل‌های امنیتی لایه‌های
فرانت‌اند، بک‌اند، لبه (CDN/nginx)، داده، مدیریت رازها و سیستم‌عامل سرور را
مستند می‌کند، به‌همراه یافته‌ها، وضعیت اصلاح، ریسک‌های پذیرفته‌شده و روش
بازتولید آزمون‌ها. هر تغییر در هدرها، احراز هویت، محدودیت نرخ، رازها یا
سخت‌سازی سرور باید این سند را (و در صورت ربط، `docs/auth-security.md`) به‌روز کند.

قالب یافته: **شناسه · شدت · لایه · شواهد · اثر · اصلاح · وضعیت**.
یافته‌های کد با شناسه‌ی `SEC-01…SEC-10` در `docs/security-review.md` تفصیل
دارند؛ یافته‌های این سند با `SEC-11…` ادامه می‌یابند.

---

## ۱) دامنه و دارایی‌ها (Scope & Assets)

| دارایی | فناوری | محل |
| --- | --- | --- |
| وب عمومی + پنل‌ها | Next.js 16.5.1 (App Router، React 19) | `apps/web` |
| API | NestJS 12 / Express 5 / Prisma 7.10.1 (`@prisma/adapter-pg`) | `apps/api` |
| پایگاه‌داده | PostgreSQL 17 (فقط شبکه داخلی داکر) | `shomalicard-v2-postgres-1` |
| کش/نشست | Redis 7 (فقط شبکه داخلی) | `shomalicard-v2-redis-1` |
| ذخیره‌سازی اشیا | MinIO (فقط شبکه داخلی) | `shomalicard-v2-minio-1` |
| لبه اختصاصی اپ | nginx 1.27-alpine | `shomalicard-v2-nginx-1` (پورت منتشرشده `8092`) |
| لبه عمومی TLS | nginx 1.27-alpine (کانتینر قدیمی، چند‌دامنه‌ای) | `shomalicard-nginx-1` (`80/443/8080`) |
| CDN | ArvanCloud (TLS کاربر، WAF، کش) | `185.143.233.235`, `185.143.234.235` |
| رجیستری ایمیج | registry:2 (فقط localhost) | `127.0.0.1:5000` |
| سرور | Ubuntu 26.04.1 LTS، Docker + UFW | `95.38.186.227` (میزبان مشترک چند‌سرویس) |

نکته‌ی مهم هم‌زیستی: این سرور **میزبان مشترک** است (classroom، rahyab،
city-electric، taranom، netdata، استک قدیمی shomalicard). هر تغییری در
`80/443/8080` یا پورت‌های `8090/8091/8093/8094/8099` به سایر سرویس‌ها آسیب
می‌زند؛ لذا سخت‌سازی‌های این سند فقط جایی اعمال شده‌اند که دامنه‌ی تأثیرشان
محدود به پلتفرم خودمان است.

---

## ۲) معماری و مرزهای اعتماد (Trust Boundaries)

```
کاربر ──TLS──▶ ArvanCloud CDN ──TLS(443)──▶ shomalicard-nginx-1 (لبه عمومی TLS)
                                              │ location /  (XFF پاس‌ترو)
                                              ▼
                                    shomalicard-v2-nginx-1 (8092، فقط داخلی)
                                       ├── / , /_next  → web:3000  (Next.js)
                                       ├── /api/       → api:4000  (NestJS)
                                       └── /minio/     → minio:9000 (read-only تصاویر)
                                              ▼
                                    postgres / redis / minio (شبکه داخلی، منتشرنشده)
```

- **مرز ۱ (کاربر↔CDN)**: TLS عمومی؛ اعتبار گواهی و پروتکل‌ها بر عهده‌ی CDN است
  (ارزیابی در بخش ۷). CDN هدر `X-Forwarded-For` کاربر واقعی و
  `X-Forwarded-Proto: https` را ست می‌کند.
- **مرز ۲ (CDN↔لبه عمومی)**: رمزگشایی در لبه‌ی عمومی روی `443` با گواهی
  Let's Encrypt؛ فقط `location /` و `/.well-known/acme-challenge` و `/netdata`
  را می‌شناسد و بقیه را به کانتینر اپ فوروارد می‌کند.
- **مرز ۳ (لبه عمومی↔لبه اپ)**: ترافیک از شبکه‌ی داکر (`172.18.0.0/16`) به
  پورت `8092` می‌رسد. این پورت با firewall داخلی docker **فقط برای همان شبکه
  و شبکه‌ی اپ** باز است (SEC-13) و از اینترنت بسته است.
- **مرز ۴ (اپ↔داده)**: هیچ سرویس داده‌ای پورت منتشرشده ندارد؛ دسترسی فقط
  درون شبکه‌ی `shomalicard-v2`. رجیستری ایمیج فقط روی `127.0.0.1`.
- **اعتماد به هدرها**: `X-Forwarded-For` فقط از دامنه‌های خصوصی داکر پذیرفته
  می‌شود (`set_real_ip_from 172.16.0.0/12`) و لبه‌ی عمومی زنجیره‌ی CDN را
  دست‌نخورده پاس می‌دهد؛ نتیجه: `$remote_addr` در اپ = IP واقعی کاربر (SEC-11).

---

## ۳) کنترل‌های امنیتی به تفکیک لایه

### ۳.۱ وب (Next.js / React)

- **هدرهای امنیتی HTML** در لبه (نه در Next): `Strict-Transport-Security`
  (۱ سال، includeSubDomains)، `X-Content-Type-Options: nosniff`،
  `X-Frame-Options: DENY`، `Referrer-Policy: strict-origin-when-cross-origin`،
  `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`،
  `Cross-Origin-Opener-Policy: same-origin` —
  `infra/nginx/locations.inc` (بلوک `location /`).
- **COOP روی HTML**: `Cross-Origin-Opener-Policy: same-origin` برای
  جداسازی پنجره‌ی بازکننده (tabnabbing/opener leak) اضافه شد. جریان پرداخت
  (popup `about:blank` → درگاه) به `window.opener` وابسته نیست (والد وضعیت را
  با polling از API می‌خواند)، پس COOP آن را نمی‌شکند.
- **security.txt**: `/.well-known/security.txt` طبق RFC 9116 از
  `infra/nginx/security.txt` (فیلدهای `Contact`/`Expires`/`Preferred-Languages`/
  `Canonical`) سرو می‌شود؛ لوکیشن `location = /.well-known/security.txt` در
  `infra/nginx/locations.inc` (alias به `/etc/nginx/conf.d/security.txt`).
- **CSP (nonce-based، بدون `'unsafe-inline'`)**: در `apps/web/src/proxy.ts`
  برای هر درخواست یک nonce تازه تولید و هدر `Content-Security-Policy` ست
  می‌شود (`script-src 'self' 'nonce-…' 'strict-dynamic' https://static.neshan.org`،
  `style-src 'self' 'nonce-…' https://static.neshan.org`، `object-src 'none'`،
  `base-uri 'self'`، `frame-ancestors 'none'`، `form-action 'self'`،
  `img-src 'self' data: blob: https:`، `worker-src 'self' blob:`). نکست خودش
  nonce را به اسکریپت‌های فریم‌ورک می‌دهد؛ اسکریپت تم (`layout.tsx`) و
  JSON-LDها و اسکریپت آنالیتیکس Umami (`https://shomalicard.ir/umami/script.js`)
  هم `nonce={nonce}` می‌گیرند (با `'strict-dynamic'`، اسکریپت بدون nonce حتی
  هم‌مبدأ هم مسدود می‌شود). چون nonce نیازمند رندر پویا است، همهٔ
  مسیرها پویا شدند (trade-off مستند در Next.js CSP guide). `location /` در
  nginx دیگر CSP ست نمی‌کند (دو هدر CSP هم‌زمان یکدیگر را قطع می‌کنند).
  باثبات: در پاسخ زنده‌ی `https://shomalicard.ir/` دیده می‌شود.
- **کامپوننت‌های بدون استایل inline:** اسلایدر (`carousel.tsx`) و نوار پیشرفت
  (`progress.tsx`) از وایب‌فارسی اقتباس و به‌جای `style` از کلاس‌های ثابت
  Tailwind و ویژگی `width` روی `<rect>` SVG استفاده می‌کنند تا با CSP
  nonce-based (بدون `'unsafe-inline'` در `style-src`) سازگار بمانند.
- **لایه‌بندی XSS**: پذیرش هر محتوای کاربر در DOM ممنوع است؛ تنها منبعِ
  `dangerouslySetInnerHTML` تگ‌های JSON-LD است که با
  `apps/web/src/lib/json-ld.ts` (`jsonLdScript`) escape می‌شود
  (`<`,`>`,`&`,`U+2028`,`U+2029`) — SEC-01.
- **عدم افشای بنر فریمورک**: `poweredByHeader: false` در
  `apps/web/next.config.ts` و `proxy_hide_header X-Powered-By` در nginx.
- **کوکی‌ها**: توکن‌های احراز هویت در کوکی `HttpOnly`/`Secure`/`SameSite=Lax`
  سمت API ست می‌شوند؛ فرانت‌اند هیچ توکنی در `localStorage` نگه نمی‌دارد.
- **منابع خارجی**: SDK نقشه فقط از `static.neshan.org`؛ `connect-src` محدود
  به `'self'` + https.
- **داده‌ی حساس در باندل**: هیچ کلید خصوصی (ملی‌پیامک/استعلام/پرداخت) در
  `NEXT_PUBLIC_*` نیست؛ فقط `NEXT_PUBLIC_NESHAN_MAP_KEY` و URL سایت عمومی.
- **دسترسی به نقشه/موقعیت**: فعال (برای انتخاب مختصات آدرس) اما محدود به
  `geolocation=(self)` و فقط با اقدام کاربر؛ پیام خطای «دسترسی به موقعیت ممکن
  نشد» یک حالت مجاز است که کاربر را به ورود دستی مختصات هدایت می‌کند.

### ۳.۲ بک‌اند (NestJS / Express)

- **CSRF**: double-submit با کوکی `sc_csrf` + هدر `x-csrf-token` و مقایسه‌ی
  زمان‌ثابت به‌همراه بررسی `Origin` برای متدهای تغییردهنده؛ معافیت فقط برای
  مسیرهای امضاشده‌ی HMAC (وبهوک/کال‌بک) —
  `apps/api/src/common/security/security.middleware.ts`.
- **JWT و نشست**: `typ==="access"` بررسی می‌شود، بلاک‌لیست + زنده‌بودن نشست
  (`sid`) در Redis، ابطال نشست از پروفایل (`/users/me/sessions`) —
  `apps/api/src/common/auth/session.store.ts`, `.../strategies/jwt.strategy.ts`.
- **OTP**: محدودیت نرخ سه‌لایه (تلفن/IP/پنجره)، هش با `OTP_PEPPER`، مقایسه‌ی
  زمان‌ثابت، قفل پس از تلاش ناموفق، اجبار `OTP_DEV_MODE=false` در production.
- **اعتبارسنجی ورودی**: `ValidationPipe` با `whitelist`/`forbidNonWhitelisted`
  و DTOهای `class-validator`؛ حذف فیلدهای ناشناس قبل از رسیدن به منطق دامنه.
- **آپلود**: allowlist نوع (`jpeg/png/webp/gif`)، سقف ۵MB، **بازرمزگذاری**
  با `sharp` به WebP (دفع polyglot)، نام UUID، ذخیره در MinIO —
  `apps/api/src/modules/uploads/uploads.controller.ts`.
- **CORS**: allowlist صریح `auth.appOrigins` با `credentials:true`؛ بدون
  بازتاب Origin دلخواه و بدون `*` — `apps/api/src/main.ts`.
- **Proxy**: `app.set("trust proxy", 1)` هم‌راستا با معماری دومرزی (CDN → لبه →
  اپ)؛ به‌دلیل SEC-11 اکنون `req.ip` همان IP واقعی کاربر است.
- **SQL/داده**: Prisma ORM؛ همه‌ی فراخوان‌های خام با `$queryRaw` پارامتریزه
  (`$executeRawUnsafe` حذف شد) — SEC-07.
- **وبهوک و پرداخت**: امضای HMAC روی raw body، تحمل زمانی، ضد تکرار با
  `eventKey`، تطبیق `amount` و `verifyPayment` نزد Payping پیش از PAID.
- **لاگ/حسابرسی**: `audit_logs` ماندگار برای درخواست‌ها و رویدادهای دامنه با
  IP، متادیتا و خروجی CSV (`docs/audit-log.md`).
- **رازها در حافظه**: سکرت‌های پلتفرم با AES-256-GCM + HKDF رمزنگاری و فقط
  برای `ADMIN` با ثبت audit آشکار می‌شوند (`SecretCryptoService`).
- **fail-fast در production**: نبودِ `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET`/
  `OTP_PEPPER`/`MINIO_ROOT_PASSWORD`/`SECRETS_KEY` یا `INQUIRY_MODE≠live` یا
  `OTP_DEV_MODE=true` باعث توقف بوت می‌شود — SEC-04/05/06.

### ۳.۳ لبه (CDN + nginx)

- **TLS لبه‌ی عمومی (منبع)**: `ssl_protocols TLSv1.2 TLSv1.3`، سیفرهای
  TLS1.2 محدود به AEAD (AES-GCM/CHACHA20 — SEC-21)، `ssl_ecdh_curve
  X25519:secp256r1:secp384r1`، گواهی Let's Encrypt
  (`/etc/letsencrypt/live/shomalicard.ir`)، `http2 on`.
- **محدودیت نرخ**: `limit_req_zone api_general` (30r/s، burst 60) روی `/api/**`
  و `api_auth` (3r/s، burst 12) روی `/api/auth/**` با `limit_req_status 429`؛
  کلید روی IP واقعی کاربر (SEC-02، SEC-11).
- **مسیر MinIO**: allowlist مسیر فقط برای `businesses/*` و `ai-ads/*` با
  پسوند `webp|png|jpe?g|gif`، `limit_except GET HEAD {deny all;}`،
  `nosniff` + `CSP: default-src 'none'; sandbox` + `CORP: same-origin`
  و پنهان‌کردن هدرهای MinIO — SEC-08.
- **کش sitemap**: `GET /api/seo/sitemap` با کش ۱۰ دقیقه‌ای و تست
  (`apps/api/src/modules/seo/seo.controller.spec.ts`) برای حذف بردار تقویت DB.
- **افشای نسخه**: `server_tokens off` در هر دو لبه؛ در لبه‌ی عمومی نیز
  `zzz-security.conf` اضافه شد تا `Server: nginx/1.27.5` دیگر لو نرود — SEC-14.
- **خدمت نکردن روی HTTP**: هر درخواست بدون `X-Forwarded-Proto: https`
  با `301` به `https://shomalicard.ir` هدایت می‌شود؛ لذا ضربه‌ی مستقیم به
  اوریجین روی `80/8080/8092` محتوای اپ را به‌صورت plaintext برنمی‌گرداند — SEC-12.
- **پورت اپ فقط داخلی**: پورت منتشرشده‌ی `8092` با زنجیره‌ی
  `SHOMALICARD-ORIGIN` در `DOCKER-USER` به `172.18.0.0/16` + `172.22.0.0/16`
  + `127.0.0.1` محدود شده است (بالقوه با docker از UFW عبور می‌کرد) — SEC-13.
- **محدودسازی مسیرها**: `client_max_body_size 20m`؛ `/.well-known` فقط برای
  ACME؛ `/netdata` پشت `auth_basic`.
- **هدرها روی همه‌ی مسیرها (SEC-22)**: نگینکس `add_header` را از `location /`
  به لوکیشن‌های خواهر (`/_next/static/`, `/api/`, `/minio/`) ارث نمی‌دهد؛ لذا
  `X-Content-Type-Options`، `Cross-Origin-Resource-Policy` و
  `Strict-Transport-Security` روی همان لوکیشن‌ها نیز صریحاً ست شده‌اند.

### ۳.۴ داده و ذخیره‌سازی

- **شبکه‌بندی**: Postgres/Redis/MinIO هیچ پورت منتشرشده‌ای ندارند؛ فقط
  سرویس‌های همان استک به آن‌ها دسترسی دارند (راستی‌آزمایی با `docker ps`).
- **Postgres**: کاربر/دیتابیس اختصاصی، رمز غیرپیش‌فرض ۴۸ کاراکتری، فایل
  `.env` سرور با مجوز `600 root:root`.
- **Redis**: `appendonly yes`، بدون پورت منتشرشده، نگه‌داری نشست‌ها/OTP/نرخ.
- **MinIO**: باکت تصاویر «read-only عمومی» است اما فقط از مسیر وردی‌شده‌ی
  لبه (`/minio/…`) و در قالب تصویر قابل خواندن است؛ باکت‌های غیرتصویری از
  لبه قابل دسترسی نیستند (SEC-08).
- **PII/کد ملی**: هویت بر پایه‌ی کد ملی (اعتبارسنجی رقم کنترلی)، شماره‌های
  تأییدشده در `VerifiedContact`/`UserPhone`؛ نام/کد ملی پس از احراز قفل می‌شود.
  تکرار/نگهداری و ادغام حساب‌ها در `docs/inquiry-user-flow.md` و `docs/wallet.md`.
- **رازهای پلتفرم**: رمزنگاری‌شده در DB (`SecretCryptoService`) با کلید
  `SECRETS_KEY` بیرون از DB.
- **نشست/توکن**: JWT فقط در کوکی `HttpOnly`؛ دسترسی به ابطال زنده از Redis.

### ۳.۵ مدیریت پیکربندی و رازها

- همه‌ی کلیدهای حساس در `.env` (gitignored) و فهرست‌شده در `.env.example`
  بدون مقدار واقعی؛ در production با `${VAR:?...}` در `docker-compose.prod.yml`
  اجبار می‌شوند و `configuration.ts` پیش‌فرض‌های ناامن را حذف می‌کند (SEC-04).
- مقادیر production راستی‌آزمایی‌شده: JWT ۹۶ کاراکتر، Postgres/MinIO ۴۸،
  `OTP_PEPPER` ۶۴، `SECRETS_KEY` ست، `AUTH_COOKIE_SECURE=true`،
  `APP_ORIGIN` شامل هر دو دامنه، `INQUIRY_MODE=live`.
- اسکن راز (gitleaks) روی کد و تاریخچه پاک است؛ تنها «یافته» یک placeholder
  مستندات بود که با بازنویسی مستند رفع و برای آینده `.gitleaks.toml` اضافه شد.

### ۳.۶ کانتینر و سیستم‌عامل سرور

- **Docker**: کانتینرها بدون افزودنی؛ سوکت `root:docker` با مجوز `660`
  (بدون عضویت کاربر عادی). رجیستری خصوصی روی `127.0.0.1:5000` بدون تأیید
  هویت اما **غیرقابل‌دسترس از بیرون**؛ کاتالوگ فقط دو ایمیج پلتفرم را نشان می‌دهد.
- **UFW**: فعال با سیاست پیش‌فرض deny؛ پورت‌های پلتفرم (`8092`) در UFW نیستند
  و به‌همین‌دلیل محدودسازی در لایه‌ی `DOCKER-USER` انجام شد (SEC-13).
- **fail2ban 1.1.0**: نصب و فعال با jail `sshd` (findtime 10m، maxretry 5،
  bantime 6h، backend systemd). در زمان فعال‌سازی، ۵ آی‌پی مهاجم بروت‌فورس
  (از جمله `92.118.39.62` با ~۱۹هزار تلاش در ۷ روز) بن شده‌اند — SEC-15.
- **sshd**: `PermitRootLogin prohibit-password`، `PasswordAuthentication no`،
  `PermitEmptyPasswords no`، `PubkeyAuthentication yes`، `X11Forwarding no`،
  `MaxAuthTries 3`، `LoginGraceTime 30` در
  `/etc/ssh/sshd_config.d/01-arvan-root-login.conf` (پیش از تغییر، ورود ریشه با
  رمز و بروت‌فورس فعال بود) — SEC-16. راستی‌آزمایی: `Permission denied
  (publickey)` برای ورود با رمز.
- **به‌روزرسانی خودکار**: `unattended-upgrades` فعال + `Allowed-Origins`
  شامل `-security`؛ ۰ به‌روزرسانی امنیتی معلق.
- **IPv6 عمومی**: ندارد (۰ آدرس global) — سطح حمله‌ی بیرونی روی v6 صفر است.
- **میزبانی مشترک**: پورت‌های `8099` (taranom) و `8094` (server-manage) از
  بیرون بازند و **به سایر سرویس‌ها** تعلق دارند؛ در این سند فقط ثبت می‌شوند
  و برای کاهش سطح حمله، هماهنگی با مالک آن‌ها لازم است.

---

## ۴) یافته‌ها و وضعیت اصلاح

### یافته‌های کد (تفصیل در `docs/security-review.md`)

| شناسه | شدت | عنوان | وضعیت |
| --- | --- | --- | --- |
| SEC-01 | بالا | XSS ذخیره‌شده از JSON-LD | ✔ اصلاح (`795cfc1`) |
| SEC-02 | متوسط | نبود محدودیت نرخ سراسری | ✔ اصلاح (`57cf4a8`) |
| SEC-03 | متوسط | نبود CSP | ✔ اصلاح (`63f4f0e`) |
| SEC-04 | متوسط | پیش‌فرض‌های ناامن رازها | ✔ اصلاح (`0912da3`) |
| SEC-05 | متوسط | بایپس پرداخت با `INQUIRY_MODE` | ✔ اصلاح (`34f3c8e`) |
| SEC-06 | متوسط | `OTP_DEV_MODE` در production | ✔ اصلاح (`34f3c8e`) |
| SEC-07 | متوسط | `$executeRawUnsafe` | ✔ اصلاح (`8fe087a`) |
| SEC-08 | بالا | سرو عمومی MinIO | ✔ اصلاح (`d498ce4`) |
| SEC-09 | پایین | وابستگی‌های آسیب‌پذیر (SCA) | ◑ جزئی (بخش ۵) |
| SEC-10 | پایین | لو رفتن راز در ابزار محلی bench | ◑ مستندسازی |

### یافته‌های زیرساخت/سرور (این سند)

#### SEC-11 — اتکای نادرست به `X-Forwarded-For` (شدت: متوسط) — ✔ اصلاح
- **لایه**: لبه + اپ (لاگ حسابرسی و محدودیت نرخ).
- **شواهد**: `set_real_ip_from 185.143.232.0/22` هرگز فعال نمی‌شد؛ IP واقعی
  fetch اوریجین از سوی CDN در `178.131.120.0/24` مشاهده شد (لاگ لبه‌ی عمومی).
  `audit_logs` عملاً `172.22.0.1` (گیت‌وی داکر، ۹۳۹۹ رکورد) را ثبت می‌کرد؛
  یعنی IP کاربر در جدول حسابرسی و کلید محدودیت نرخ گم می‌شد.
- **اثر**: محدودیت نرخ «به‌ازای کاربر» به «به‌ازای نود CDN» تبدیل می‌شد و
  ردیابی سوءاستفاده/حسابرسی بی‌اثر بود (خود یک ابزار دورزدن limit).
- **اصلاح**: نظر به اینکه لبه‌ی عمومی زنجیره‌ی CDN را دست‌نخورده پاس می‌دهد،
  در `infra/nginx/nginx.conf` فقط به شبکه‌های داخلی اعتماد شد
  (`set_real_ip_from 172.16.0.0/12` + `127.0.0.1/32`) و در لبه‌ی عمومی
  `X-Forwarded-For` از `$proxy_add_x_forwarded_for` به `$http_x_forwarded_for`
  تغییر یافت (که IP نود CDN را تزریق نکند).
- **راستی‌آزمایی**: پس از استقرار، رکوردهای تازه‌ی `audit_logs` مقدار
  `5.217.51.147` (IP واقعی تست) را ثبت کردند.
- **باقی‌مانده**: افزودن دامنه‌های معتبر ArvanCloud به این اعتماد پس از
  تأیید رسمی با provider (ریسک پذیرفته‌شده، بخش ۵).

#### SEC-12 — سرو plaintext اپ از روی ضربه‌ی مستقیم به اوریجین (شدت: متوسط) — ✔ اصلاح
- **لایه**: لبه.
- **شواهد**: `http://95.38.186.227/`, `:8080/`, `:8092/` با `Host: shomalicard.ir`
  پاسخ `200` (بدون ریدایرکت) می‌دادند؛ یعنی اپ روی اوریجین بدون TLS سرو می‌شد.
- **اثر**: دورزدن WAF/کش/محدودیت CDN و ارائه‌ی اپ روی کانال plaintext.
- **اصلاح**: در `location /` نگینکس اپ، درخواست‌های بدون
  `X-Forwarded-Proto: https` با `301` به دامنه‌ی کانونیکال هدایت می‌شوند
  (فقط برای مسیر HTML/Document تا اپ‌های ماشینی‌به‌ماشینی مختل نشوند).
- **راستی‌آزمایی**: `:8092`, `:80`, `:8080` → `301 https://shomalicard.ir/`؛
  ترافیک واقعی CDN همچنان `200`.

#### SEC-13 — دورزدن UFW با پورت منتشرشده‌ی داکر (شدت: متوسط) — ✔ اصلاح
- **لایه**: سرور/داکر.
- **شواهد**: `shomalicard-v2-nginx-1` روی `0.0.0.0:8092` منتشر شده و
  `8092` در UFW مجاز نبود، اما از اینترنت قابل دسترسی بود (قاعده‌ی
  `DOCKER-USER` خالی و DNAT داکر قبل از UFW اعمال می‌شود).
- **اثر**: دورزدن CDN و ورود مستقیم به اپ از اینترنت؛ نقض فرض «تنها لبه‌ی
  عمومی مسیر ورود است» (که SEC-11 بر آن بنا شده).
- **اصلاح**: زنجیره‌ی `SHOMALICARD-ORIGIN` با مچ
  `conntrack --ctstate DNAT --ctorigdstport 8092` در `DOCKER-USER`؛ فقط
  شبکه‌های `172.18.0.0/16` (لبه‌ی عمومی) و `172.22.0.0/16` (شبکه‌ی اپ) و
  `127.0.0.1` مجازند. پایدارسازی با
  `/usr/local/sbin/shomalicard-netrules.sh` و یونیت
  `shomalicard-netrules.service` (بعد از `docker.service`).
- **راستی‌آزمایی**: دسترسی مستقیم `:8092` → timeout؛ مسیر داخلی لبه → `301`
  و سایت زنده → `200`.
- **بازگردانی**: `iptables -D DOCKER-USER -p tcp -m conntrack --ctstate DNAT
  --ctorigdstport 8092 -j SHOMALICARD-ORIGIN` و `systemctl disable
  shomalicard-netrules`.

#### SEC-14 — افشای نسخه‌ی nginx در لبه‌ی عمومی (شدت: پایین) — ✔ اصلاح
- **لایه**: لبه.
- **شواهد**: پاسخ مستقیم اوریجین `Server: nginx/1.27.5` برمی‌گرداند (CDN این
  هدر را با `Server: ArvanCloud` جایگزین می‌کند، اما ضربه‌ی مستقیم نسخه را لو می‌دهد).
- **اصلاح**: فایل `zzz-security.conf` در
  `/var/www/shomalicard.ir/infra/nginx/` با `server_tokens off;` (این دایرکتوری
  bind-mount کانتینر لبه‌ی عمومی است) + reload.
- **راستی‌آزمایی**: `Server: nginx` بدون نسخه.

#### SEC-15 — نبود محافظت در برابر بروت‌فورس SSH (شدت: بالا در بستر مشترک) — ✔ اصلاح
- **لایه**: سیستم‌عامل سرور.
- **شواهد**: `fail2ban` نصب نبود؛ لاگ نشان می‌داد `92.118.39.62` در ۷ روز
  ~۱۸٬۹۷۹ تلاش و چندین آی‌پی دیگر هزاران تلاش کرده‌اند و
  `PasswordAuthentication yes` فعال بود.
- **اصلاح**: نصب `fail2ban 1.1.0` + `/etc/fail2ban/jail.local` با jail `sshd`
  و whitelist آی‌پی‌های مدیریتی؛ فعال‌سازی با `systemctl enable --now`.
- **راستی‌آزمایی**: `fail2ban-client status sshd` → ۵ آی‌پی بن‌شده در دقایق اول.

#### SEC-16 — ورود ریشه با رمز روی SSH (شدت: بالا) — ✔ اصلاح
- **لایه**: سیستم‌عامل سرور.
- **شواهد**: `PermitRootLogin yes` (drop-in اختصاصی ArvanCloud) + رمز فعال
  برای `root` (`passwd -S` → `P`) و تلاش‌های `Failed password for root` در لاگ.
  موفقیت‌های ورود صرفاً `publickey` از IPهای مدیریتی بودند.
- **اصلاح**: بازنویسی
  `/etc/ssh/sshd_config.d/01-arvan-root-login.conf` با `prohibit-password` و
  خاموش‌کردن احراز با رمز و X11 و کاهش `MaxAuthTries`/`LoginGraceTime`.
  اعمال با بالگرد «بازگشت خودکار پس از ۵ دقیقه» انجام شد و پس از تأیید ورود
  کلید، بالگرد غیرفعال شد؛ سپس `systemctl reload ssh`.
- **راستی‌آزمایی**: ورود با کلید برقرار؛ ورود با رمز → `Permission denied
  (publickey)`؛ `sshd -T` مقادیر سخت‌شده را برمی‌گرداند.

#### SEC-17 — ایمیج‌های بدون نسخه‌ی ثابت (شدت: پایین) — ◻ باز/مستند
- **لایه**: کانتینر (زنجیره‌ی تأمین).
- **شواهد**: `docker-compose.prod.yml` برای `minio/minio:latest` و در سرور
  `registry:2` از تگ شناور استفاده می‌کند → استقرار غیرتکرارپذیر و ارتقای
  بی‌اعلان.
- **اثر**: تغییر ناگهانی ایمیج می‌تواند رفتار یا آسیب‌پذیری را عوض کند.
- **اصلاح پیشنهادی**: قفل‌کردن با digest (`minio/minio@sha256:…`) و یادداشت
  فرایند «بررسی هفتگی CVE ایمیج‌ها» (بخش ۸). این تغییر نیازمند ارتقای
  برنامه‌ریزی‌شده و بازآزمایی سلامت است و در این مرحله فقط ثبت می‌شود.

#### SEC-18 — جعل ایمیل دامنه (SPF نرم + DMARC مانیتور) (شدت: پایین) — ◻ پیشنهاد
- **لایه**: DNS/ایمیل (سیستم اطلاع‌رسانی).
- **شواهد**: `TXT shomalicard.ir = "v=spf1 mx ~all"` و
  `_dmarc.shomalicard.ir = "v=DMARC1; p=none; rua=mailto:dmarc@..."`؛ رکورد
  DKIM برای سلکتور پیش‌فرض یافت نشد (سلکتور ارائه‌دهنده باید تأیید شود).
- **اثر**: امکان ارسال ایمیل جعلی با دامنه‌ی پلتفرم (فیشینگ و جعل
  ایمیل‌های تراکنشی).
- **اصلاح**: SPF با `-all`، DMARC با `p=quarantine` سپس `p=reject`، و
  روشن‌کردن DKIM نزد ارائه‌دهنده (Chabokan) + پایش `rua`. جزئیات در
  `docs/security-testing.md` (SEC-18) و `docs/notification-system.md`.

#### SEC-19 — نبود رکورد CAA (شدت: اطلاعی) — ◻ پیشنهاد
- **لایه**: DNS/گواهی.
- **اثر**: هر CA می‌تواند گواهی برای دامنه صادر کند.
- **اصلاح**: افزودن `CAA` برای `letsencrypt.org` (و CA معتبر CDN) با
  `issue`/`issuewild` متناسب.

#### SEC-20 — BREACH روی لبه‌ی CDN (شدت: متوسط، دامنه‌ی CDN) — ◻ مشاهده/تیکت
- **لایه**: لبه (فشرده‌سازی CDN).
- **شواهد**: testssl روی لبه: «gzip deflate br HTTP compression detected».
- **اثر/کاهش**: رازها در کوکی `HttpOnly` هستند و پاسخ‌ها راز درون‌بدنه
  ندارند؛ `Cache-Control: no-store` روی مسیرهای حساس ست است. تصمیم درباره‌ی
  خاموش‌کردن gzip/br با ArvanCloud.

#### SEC-21 — سیفرهای منسوخ CBC در TLS 1.2 لبه (شدت: پایین) — ✔ اصلاح
- **لایه**: لبه (TLS منبع).
- **شواهد**: testssl روی اوریجین `cipher-tls1_2_xc009/xc00a/xc023/xc024`
  (AES-CBC) و دو سیفر Camellia را به‌عنوان LOW گزارش کرد؛
  `openssl s_client -tls1_2 -cipher ECDHE-ECDSA-AES128-SHA` اتصال برقرار می‌کرد.
- **اثر**: سیفرهای CBC با «padding oracle» (Lucky13) و بدون AEAD در معرض
  حمله‌های تخصصی‌ترند و از توصیه‌ی Mozilla/OWASP عقب‌اند.
- **اصلاح**: فهرست `ssl_ciphers` به AEAD-only محدود شد (GCM/CHACHA20) +
  `ssl_ecdh_curve X25519:secp256r1:secp384r1`.
- **راستی‌آزمایی**: `ECDHE-ECDSA-AES128-SHA` → `handshake failure`؛
  GCM/CHACHA20 → OK؛ سایت زنده → `200`.

#### SEC-22 — نبود هدرهای امنیتی روی لوکیشن‌های غیرِ `location /` (شدت: پایین) — ✔ اصلاح
- **لایه**: لبه (nginx).
- **شواهد**: اسکن فعال OWASP ZAP گزارش داد `https://shomalicard.ir/_next/static/*`
  بدون `X-Content-Type-Options` و `Strict-Transport-Security` پاسخ می‌دهد و
  `/api/` نیز HSTS ندارد. ریشه: نگینکس `add_header` را از `location /` به
  لوکیشن‌های مجزا (`/_next/static/`, `/api/`, `/minio/`) **ارث نمی‌دهد**، پس
  هدرهای ست‌شده در `location /` فقط به اسناد HTML می‌رسیدند.
- **اثر**: دارایی‌های استاتیک بدون `nosniff` سرو می‌شدند (بارِ کم‌اثر ولی
  خلاف توصیه‌ی OWASP Secure Headers) و کلاینت‌های فقط-API هرگز HSTS نمی‌گرفتند.
- **اصلاح**: تکرار صریح `X-Content-Type-Options: nosniff`،
  `Cross-Origin-Resource-Policy: same-origin` و
  `Strict-Transport-Security: max-age=31536000; includeSubDomains` در بلوک‌های
  `/_next/static/`، `/api/` و `/minio/` در `infra/nginx/locations.inc`.
- **راستی‌آزمایی**: درخواست مستقیم به اوریجین `/_next/static/…` اکنون
  `nosniff` + HSTS + CORP برمی‌گرداند؛ `/api/health` و `/minio/…` نیز HSTS
  دارند. نسخه‌ی کش‌شده‌ی CDN تا پاک‌سازی کش یا بیلد بعدی (نام فایل‌های هش‌شده
  عوض می‌شود) هدر قدیمی را نگه می‌دارد — بی‌اثر عملی چون HSTS سراسر دامنه است.

### یافته‌های پذیرفته‌شده‌ی اسکن فعال ZAP (بدون تغییر عمدی)

| یافته‌ی ZAP | شدت | تصمیم |
| --- | --- | --- |
| `CSP: script-src 'unsafe-inline'` | متوسط | ✔ رفع‌شده: CSP مبتنی بر nonce در `apps/web/src/proxy.ts`؛ `'unsafe-inline'` حذف شد. |
| `CSP: style-src 'unsafe-inline'` | متوسط | ✔ رفع‌شده: `style-src` بدون `'unsafe-inline'`؛ استایل‌های inline نقشه به کلاس CSS منتقل شدند. |
| `CSP: Wildcard Directive` (`img-src`/`connect-src` شامل `https:`) | متوسط | پذیرفته: کاشی‌های نقشه و منابع تصویری می‌توانند میزبان‌های متعدد باشند؛ محدودسازی پس از شناسایی کامل میزبان‌ها. |
| `Cookie No HttpOnly Flag` (کوکی `sc_csrf`) | پایین | طرّاحی عمدی: توکن CSRF باید توسط JS خوانده شود (double-submit)؛ کوکی‌های نشست (`sc_access`/`sc_refresh`) `HttpOnly`اند. |
| `Big Redirect`/`Content-Type Missing` روی `307/308` و مسیرهای دایرکتوری | اطلاعی | غیرمسئله: پاسخ بدون بدنه، هدر نوع لازم ندارد. |

---

## ۵) ریسک‌های پذیرفته‌شده (Accepted Risks)

هر مورد با دلیل، اثر واقعی و شرط بازبینی ثبت می‌شود (الگوی OWASP ASVS §1.14).

1. **زنجیره‌ی minio → query-string → decode-uri-component / stream-json
   (SCA: ۲ moderate/high در ابزار، بدون بهره‌برداری واقعی)**.
   `minio@8.0.7` (آخرین نسخه) این دو را با محدوده‌ی `^7.1.3`/`^1.8.0` قفل کرده
   است؛ نسخه‌ی اصلاح‌شده‌ی `decode-uri-component` (۰.۵.۱) **ESM-only** است و
   زنجیره‌ی CJS مینیو را می‌شکند (آزمایش شد: `query-string.parse` خطا داد).
   کدهای آسیب‌پذیر فقط در مسیرهای داخلی مینیو (`internal/client.js`،
   `helpers.js`، `notification.js`) و برای ورودی ساخت‌شده‌ی خود سرور
   استفاده می‌شوند، نه ورودی کاربر. **بازبینی**: با انتشار نسخه‌ی بعدی مینیو.
2. **`prisma/@prisma/config/effect/mysql2` (SCA: high، alat توسعه/DB غیرفعال)**.
   رانتایم روی PostgreSQL است (`@prisma/adapter-pg`)؛ `mysql2` هیچ‌گاه بارگذاری
   نمی‌شود و آسیب‌پذیری آن (SQLi در حالت `NO_BACKSLASH_ESCAPES`) بی‌اثر است.
   اصلاح نیازمند ارتقای major به `prisma@8` است که ریسک عملیاتی دارد.
   **بازبینی**: برنامه‌ی مهاجرت جداگانه (نه در حین به‌روزرسانی امنیتی).
3. **BREACH (متوسط، لبه‌ی CDN)**: فشرده‌سازی gzip+br روی پاسخ‌های دارای راز
   ذخیره‌شده؛ چون توکن‌ها در کوکی `HttpOnly` هستند و پاسخ‌ها راز درون‌بدنه
   ندارند، بهره‌برداری عملی بعید است. **کاهش**: ارسال `Cache-Control: no-store`
   روی مسیرهای حساس و بررسی گاه‌به‌گاه. (تصمیم نهایی درباره‌ی gzip با
   ArvanCloud است.)
4. **دامنه‌های معتبر CDN**: تا تأیید رسمی ArvanCloud مبنی بر فهرست کامل
   آی‌پی‌های fetch اوریجین، اعتماد XFF فقط بر شبکه‌های داخلی است (SEC-11).
   اثر باقی‌مانده صفر است (مسیر واقعی حل شد) اما محدودسازی اوریجین به رنج CDN
   تا آن زمان اعمال نمی‌شود.
5. **ابزار محلی `bench/results/*.json`**: شامل JWT تولیدی تست بار (در
   `.gitignore` و هرگز commit نشده). **اقدام**: تذکر به تیم که این فایل‌ها را
   منتشر نکنند؛ در `.gitleaks.toml` مسیر allowlist شد.
6. **پورت‌های ۸۰۹۹/۸۰۹۴ سایر سرویس‌ها**: خارج از دامنه‌ی این پلتفرم؛ فقط
   ثبت می‌شود و اصلاح آن نیازمند هماهنگی با مالکان است.
7. **CBC cipherهای TLS 1.2 لبه‌ی CDN (low؛ LUCKY13/ملی DES)**: کنترل آن در
   ArvanCloud است؛ در صورت نیاز تیکت ارتقای سیفر.

---

## ۶) سخت‌سازی سرور — runbook (چه چیزی اعمال شد)

همه‌ی موارد زیر روی `95.38.186.227` اعمال و راستی‌آزمایی شده‌اند. برای تغییر
های بعدی، همان ترتیب را رعایت کنید و بکاپ پیش از تغییر بگیرید.

| گام | فایل/فرمان | تأیید |
| --- | --- | --- |
| نصب fail2ban | `/etc/fail2ban/jail.local`، `systemctl enable --now fail2ban` | `fail2ban-client status sshd` |
| سخت‌سازی sshd | `/etc/ssh/sshd_config.d/01-arvan-root-login.conf` (+`.bak-security`)، `sshd -t` سپس `systemctl reload ssh` | `sshd -T \| grep -E "passwordauth\|permitroot"` |
| پورت اپ فقط داخلی | `/usr/local/sbin/shomalicard-netrules.sh` + `shomalicard-netrules.service` | `iptables -S DOCKER-USER` |
| افشای نسخه | `/var/www/shomalicard.ir/infra/nginx/zzz-security.conf` + reload | `curl -skI … \| grep -i server` |
| پاس‌تروی XFF در لبه‌ی عمومی | `/var/www/shomalicard.ir/infra/nginx/locations.inc` (+`.bak-sec-fix`) | `peer.log` / `audit_logs` |
| اعتماد درست real-IP | `infra/nginx/nginx.conf` (بخش ۳.۳) | `curl` + `audit_logs` |
| منع سرو plaintext | `infra/nginx/locations.inc` (SEC-12) | `curl` اوریجین → `301` |
| به‌روزرسانی خودکار | `systemctl is-enabled unattended-upgrades` | فعال + صفر آپدیت معلق |

> نکته‌ی مهم: کانفیگ لبه‌ی عمومی در `/var/www/shomalicard.ir/infra/nginx/`
> زندگی می‌کند و **بخشی از این مخزن نیست**؛ تغییرات XFF و `server_tokens` آن‌جا
> ثبت شده‌اند و اگر آن دایرکتوری از جای دیگری بازنویسی شود، باید دوباره اعمال
> شوند. توصیه: این فایل‌ها را به مخزن منتقل کنید یا در اسکریپت استقرار بگنجانید.

---

## ۷) نتایج آزمون‌های امنیتی (Security Testing)

ابزارها از منابع معتبر انتخاب شده و روی هدف واقعی (سایت زنده و سرور)
اجرا شده‌اند.

| ابزار (نسخه) | دامنه | نتیجه |
| --- | --- | --- |
| **OWASP ZAP** (2.17.1؛ spider + passive + active scan) | `https://shomalicard.ir` | ۰ یافته‌ی بالا؛ ۳ یافته‌ی متوسط CSP (`unsafe-inline`/wildcard) و چند یافته‌ی پایین/اطلاعی. هدرهای `/_next/static/*` با SEC-22 و `unsafe-inline` با CSP مبتنی بر nonce رفع شد؛ wildcard پذیرفته (جدول بالای بخش ۷). |
| **nuclei** (3.11.1 + ۳۹۱۸ تمپلیت، ۱۰٬۰۶۸ درخواست) | سایت زنده | **۰ یافته**؛ ۵۵ خطا همه ۴۲۹ (نتیجه‌ی مطلوب محدودیت نرخ خودمان) |
| **testssl.sh** (v3.2) | لبه‌ی CDN (`185.143.23x.235`) | TLS 1.2/1.3 فقط، HSTS ۳۶۵روزه + includeSubDomains، HTTP/2، گواهی ECDSA P-256؛ ۱ یافته‌ی متوسط (BREACH) و ۱۲ یافته‌ی پایین (سیفرهای CBC)؛ بدون critical/high |
| **testssl.sh** | اوریجین `95.38.186.227:443` | TLS 1.2/1.3 (تنظیم خودمان)، بدون پروتکل منسوخ |
| **npm audit** | وابستگی‌های monorepo | از ۱۰ به ۸ کاهش (۲ مورد low با ارتقای `@nestjs/cli` و `minimatch` رفع)؛ باقی‌مانده در بخش ۵ |
| **gitleaks** | کد + تاریخچه‌ی گیت | پاک (پس از اصلاح placeholder مستندات + افزودن `.gitleaks.toml`) |
| **trivy** (0.77) | Dockerfileها + اسکنر راز/کانفیگ | misconfig/secret: صفر در مخزن؛ فقط JWTهای ابزار محلی bench (gitignored) |
| **hadolint** (2.17) | `apps/api/Dockerfile`, `apps/web/Dockerfile` | ۰ نکته |
| **retire.js** | وابستگی‌های جاوااسکریپت | ۰ یافته |
| **fail2ban** | لاگ SSH سرور | بروت‌فورس فعال؛ ۵ بن در دقایق اول |
| **اسکن هدر/سئو/پرفورمنس** (۲۰۲۶-۱۲-۲۸؛ ۴۹ تست: ۳۹ موفق، ۵ ناموفق، ۵ هشدار) | `https://shomalicard.ir` | ۴ مورد قابل‌اقدام اصلاح شد: COOP (قرمز)، `/.well-known/security.txt` (قرمز)، `og:image` (هشدار)، `width/height` + `loading=lazy` تصاویر (۲ قرمز). موارد باقی‌مانده پذیرفته/کاذب — جدول زیر. |

### یافته‌های اسکن هدر/سئو/پرفورمنس ۲۰۲۶-۱۲-۲۸

| یافته | شدت | تصمیم |
| --- | --- | --- |
| `CSP: unsafe-inline` | هشدار | ✔ رفع‌شده: CSP مبتنی بر nonce در `apps/web/src/proxy.ts` (بدون `'unsafe-inline'` در `script-src`/`style-src`). |
| `Cross-Origin-Opener-Policy` غایب | قرمز | ✔ اصلاح‌شده: `same-origin` در `location /` (بلوک HTML). |
| `/.well-known/security.txt` غایب | قرمز | ✔ اصلاح‌شده: `infra/nginx/security.txt` + لوکیشن nginx. |
| `og:image` ناقص | هشدار | ✔ اصلاح‌شده: `apps/web/public/og-image.png` (۱۲۰۰×۶۳۰) + `openGraph.images`/`twitter.images` در `layout.tsx`. |
| اسکریپت مسدودکنندهٔ رندر (`/_next/static/chunks/*.js`) | قرمز | کاذب: اسکریپت تگ‌دار `noModule` (پلی‌فیل مرورگرهای قدیمی) است و مرورگرهای مدرن آن را بارگذاری/اجرا نمی‌کنند. |
| تصاویر بدون `width/height` | قرمز | ✔ اصلاح‌شده: همهٔ `<img>`های `apps/web/src` ابعاد گرفتند (CLS). |
| تصاویر بدون `loading=lazy` | قرمز | ✔ اصلاح‌شده: تصاویر فهرست/کارت `loading="lazy" decoding="async"`؛ پیش‌نمایش‌های آپلود عمداً eager. |
| TTFB ۱۵۹۱ms | هشدار | ✔ بهبود: `serverGetPublic` با کش Data Cache (۶۰ث) برای داده‌های عمومی + کش درون‌حافظه‌ای ۳۰ث در `HomeSectionsService`؛ رندر پویا (اجبار nonce) باقی می‌ماند. |
| HTML ۱۰۴KB | هشدار | ✔ بهبود: `homeBusinessCardSelect` به فیلدهای واقعی کارت صفحهٔ اصلی محدود شد (کاهش payload RSC). |
| JS ۴۴۵KB | هشدار | ◻ جزئی: `SupportWidget` با `next/dynamic` از باندل اولیه جدا شد؛ بخش عمده (react-dom/next) فریم‌ورک است و قابل کاهش نیست. |

**نحوه‌ی بازتولید (خلاصه)**

```bash
# فرانت/بک
cd apps/api && npx eslint . --max-warnings=0 && npm test
cd apps/web && npx eslint . --max-warnings=0 && npx tsc --noEmit && npm run build
# وابستگی‌ها و راز
npm audit --omit=dev ; npm audit
gitleaks detect --source=. --config=.gitleaks.toml -v      # (نصب/کانتینر)
hadolint apps/api/Dockerfile apps/web/Dockerfile
# هدرها و لبه
curl -sI https://shomalicard.ir/ | grep -Ei "content-security-policy|strict-transport|x-frame|referrer|permissions|x-powered"
curl -s -o /dev/null -w "%{http_code}\n" -H "Host: shomalicard.ir" http://95.38.186.227:8092/   # باید بسته باشد (timeout)
# TLS
testsslsh --quiet shomalicard.ir:443 ; testssl.sh --sni shomalicard.ir 95.38.186.227:443
# سرور
ssh root@95.38.186.227 'fail2ban-client status sshd; sshd -T | grep -E "permitrootlogin|passwordauthentication"; iptables -S DOCKER-USER'
```

---

## ۸) نگه‌داشت دوره‌ای (Maintenance Checklist)

- **هفتگی**: `npm audit` (prod)، بررسی CVE ایمیج‌های پایه، بازبینی
  `fail2ban-client status sshd` و `journalctl -u ssh`.
- **ماهانه**: به‌روزرسانی ایمیج‌های پایه (`postgres/redis/minio/nginx`) با
  احتیاط و بازآزمایی سلامت؛ بررسی `apt list --upgradable` و آپدیت‌های امنیتی.
- **ماهانه (DNS/ایمیل)**: پایش گزارش `rua` دامنه و راستی‌آزمایی
  `dkim=pass`/`spf=pass`؛ ارتقای DMARC به `p=reject` پس از اطمینان (SEC-18/19).
- **فصلی**: اجرای ZAP + nuclei + testssl و ثبت گزارش؛ بازبینی CSP (nonce
  پیاده شد؛ پایش `strict-dynamic`/allowlist و بازبینی `style-src`)، بازبینی
  ماندگاری لاگ و مجوز داده‌های PII.
- **سالانه/پس از حادثه**: چرخش رازها (JWT، `SECRETS_KEY`، رمزهای DB/MinIO،
  توکن‌های ملی‌پیامک/استعلام/پرداخت)، بازبینی دسترسی‌های ادمین و ABAC.
- **پس از هر استقرار**: راستی‌آزمایی هدرهای زنده، سلامت `api`, `web`, `nginx`،
  مسیرهای `/api/health`، `/minio/…` و ریدایرکت `301` روی HTTP مستقیم.

---

## ۹) منابع و استانداردها

- **OWASP Cheat Sheet Series**: Cross Site Scripting (XSS) Prevention،
  Content Security Policy، HTTP Strict Transport Security، HTTP Headers،
  CSRF Prevention، File Upload، SSRF Prevention، Node.js Security،
  Password Storage، Session Management، TLS Cipher String.
- **OWASP ASVS 4.0/5.0** (خصوصاً §1 (معماری)، §3 (نشست)، §4 (کنترل دسترسی)،
  §5 (اعتبارسنجی)، §14 (پیکربندی)) و **OWASP API Security Top 10 (2023)**.
- **OWASP Top 10 (2021)**: A01 Broken Access Control، A03 Injection،
  A05 Security Misconfiguration، A06 Vulnerable Components،
  A07 Authentication Failures، A09 Logging Failures.
- **CIS Benchmarks**: Ubuntu Linux 24.04/26.04 LTS، Docker، nginx.
- **Mozilla Web Security Guidelines** و **MDN**: `X-Frame-Options`،
  `Referrer-Policy`، `Permissions-Policy`، `Strict-Transport-Security`،
  `X-Forwarded-For` و `X-Content-Type-Options`.
- **Next.js/React**: مستندات امنیتی نکست (CSP، `poweredByHeader`، server
  actions)؛ **NestJS**: Security techniques، Rate limiting؛
  **Express**: Security Best Practices.
- **ArvanCloud**: مستندات دامنه/CDN و کش؛ درخواست رسمی فهرست آی‌پی‌های
  fetch اوریجین (بند SEC-11).
- **ابزارها**: OWASP ZAP، testssl.sh (IANA/SWAN)، nuclei/ProjectDiscovery،
  gitleaks، Trivy (Aqua)، Hadolint، retire.js، `npm audit` (GitHub Advisory).
- **NIST SP 800-63B** (احراز هویت/OTP) و **RFC 9110/9116** (HTTP/HSTS).
