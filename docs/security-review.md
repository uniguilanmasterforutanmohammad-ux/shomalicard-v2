# گزارش بازبینی امنیتی کامل (دیدِ مهاجم) — فرانت و بک‌اند

تاریخ: ۲۰۲۶-۱۲-۲۷ · دامنه: `shomalicard.ir` · استک: NestJS 12 (Express 5) + Next.js 16.5.1 / React 19

این سند نتیجهٔ **بازبینی فعال امنیتی (active audit)** روی کل مونوریپو
(`apps/api` و `apps/web`) است. روش کار بر پایهٔ چک‌لیست‌های
«Security Best Practices» برای Express / Next.js / React و منابع مرجع
OWASP توصیه‌شده در انتهای سند است و یافته‌ها با شناسهٔ قاعده (Rule ID) و
مسیر/شمارهٔ خط ارجاع داده شده‌اند.

> قالب هر یافته: شناسه · شدت · محل · شواهد · اثر · اصلاح · کاهش ریسک · نکتهٔ مثبت‌کاذب.

---

## ۰) خلاصهٔ اجرایی (Executive Summary)

در مجموع لایهٔ احراز هویت/نشست، CSRF، هدرهای امنیتی و وبهوک‌ها **به‌صورت
حرفه‌ای و استاندارد پیاده شده‌اند** و در تنظیمات تولید فعلی روی سرور مقادیر
حساس (JWT، پسورد، MinIO، `SECRETS_KEY`، `AUTH_COOKIE_SECURE`) همه **غیرپیش‌فرض
و قوی** هستند. یک آسیب‌پذیری **بالا** (XSS ذخیره‌شده از طریق JSON-LD) و چند
مورد **متوسط/پایین** باقی مانده است که در ادامهٔ همین کار به‌ترتیب اصلاح
می‌شوند.

نکتهٔ مطرح‌شدهٔ شما دربارهٔ هدرهای امنیتی صفحه‌های HTML و `X-Powered-By`
**صحت داشت** و در کامیت `7bd56cc` اصلاح شده است؛ تنها موردِ باقی‌مانده از آن
گروه، نبودِ **CSP** است (یافتهٔ SEC-03).

---

## ۱) کنترل‌های مؤثر و تأییدشده (چیزهایی که درست است)

این‌ها را بررسی کردم و مشکلی ندارند (شواهد آورده شده تا در آینده دوباره
بازبینی نشوند):

- **CSRF دوگانه (double-submit)**: `apps/api/src/common/security/security.middleware.ts` —
  کوکی `sc_csrf` (غیر HttpOnly، `SameSite=Lax`) + هدر `x-csrf-token` با
  مقایسهٔ زمان‌ثابت؛ بررسی `Origin` برای متدهای تغییردهنده؛ معافیت فقط برای
  مسیرهای مبتنی‌بر امضای HMAC (وبهوک/کال‌بک Payping).
- **کوکی‌های احراز هویت**: `apps/api/src/modules/auth/auth-cookies.service.ts` —
  `HttpOnly`، `Secure` (شرطی و در تولید «true»)، `SameSite=Lax`، مسیر محدود برای
  رفرش‌توکن.
- **JWT**: `apps/api/src/modules/auth/strategies/jwt.strategy.ts` — بررسی `typ==="access"`،
  بررسی لیست بلاک و زنده‌بودن نشست (`sid`) در Redis.
- **OTP**: محدودیت نرخ (تلفن/IP)، هش با pepper، مقایسهٔ زمان‌ثابت، قفل پس از
  تلاش‌های ناموفق.
- **آپلود تصویر**: `apps/api/src/modules/uploads/uploads.controller.ts` — allowlist نوع
  (jpeg/png/webp/gif)، محدودیت ۵MB، **بازرمزگذاری مجدد** به WebP با `sharp`
  (دفع polyglot/تصویر مخرب)، نام شیء تصادفی (UUID) و ذخیره در MinIO.
- **وبهوک رهیاب**: `apps/api/src/modules/store/delivery/delivery-webhook.controller.ts` +
  `delivery.service.ts` — امضای HMAC روی **raw body**، تحمل زمانی، ضدتکرار با
  `eventKey` یکتا، محدودیت نرخ برداشتی.
- **کال‌بک پرداخت**: بررسی `status`/`reference`، تطبیق `amount`، و
  `verifyPayment` نزد Payping پیش از علامت‌گذاری PAID.
- **هدرهای امنیتی HTML**: `infra/nginx/locations.inc` — HSTS، `X-Content-Type-Options`،
  `X-Frame-Options`، `Referrer-Policy`، `Permissions-Policy` و `server_tokens off`؛
  `X-Powered-By` در Express/Next/Nginx حذف شده.
- **CORS**: `apps/api/src/main.ts` — allowlist صریح `auth.appOrigins` + `credentials:true`
  (بدون بازتاب Origin دلخواه و بدون `*`).
- **`trust proxy`**: `app.set("trust proxy", 1)` متناسب با یک لبهٔ اعتمادشده (Nginx با
  `real_ip` از رنج‌های CDN).
- **رمزنگاری سکرت‌های پلتفرم**: `SecretCryptoService` (AES-256-GCM + HKDF)، دسترسی
  فقط `ADMIN` و ثبت audit برای `reveal`/`auto-login`.
- **تنظیمات تولید روی سرور (راستی‌آزمایی‌شده)**: `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET`
  (۹۶ کاراکتر)، `POSTGRES_PASSWORD`/`MINIO_ROOT_PASSWORD` (۴۸ کاراکتر)، `OTP_PEPPER`
  (۶۴)، `SECRETS_KEY` ست، `AUTH_COOKIE_SECURE=true`، `APP_ORIGIN=https://shomalicard.ir,https://www.shomalicard.ir`.
  نُت: پیش‌فرض‌های ضعیف موجود در `docker-compose.prod.yml` **در حال حاضر فعال
  نیستند**، اما به‌عنوان ریسک «استقرار تازه» در SEC-04 پوشش داده شده است.
- **نسخهٔ Next.js**: `16.5.1` بالاتر از آستانهٔ آسیب‌پذیری «react2shell»
  (CVE‑2025‑66478) است.

---

## ۲) یافته‌ها

### SEC-01 — XSS ذخیره‌شده از طریق JSON-LD بدون escape (شدت: بالا)

- **Rule ID**: REACT-XSS-001 / NEXT-XSS-001 / JS-XSS-001
- **محل**:
  - `apps/web/src/app/page.tsx:59`
  - `apps/web/src/app/feed/page.tsx:71` و `:75`
  - `apps/web/src/app/businesses/[slug]/page.tsx:93` و `:99`
  - `apps/web/src/app/businesses/page.tsx:130` و `:134`
  - `apps/web/src/app/posts/[id]/page.tsx:98` و `:102`
  - `apps/web/src/app/business-cards/page.tsx:133` و `:137`
  - سازنده‌ها: `apps/web/src/lib/seo.ts` (`buildPostJsonLd`, `buildBusinessJsonLd` …)
- **شواهد**: محتوای ساخت‌شده توسط کاربر (نام/توضیح کسب‌وکار و `articleBody: post.content`)
  بدون پاک‌سازی وارد `JSON.stringify` و سپس با `dangerouslySetInnerHTML` داخل
  تگ `<script type="application/ld+json">` تزریق می‌شود. `JSON.stringify` کاراکتر
  `<` را escape نمی‌کند.
- **اثر**: مهاجم (مالک کسب‌وکار/نویسندهٔ پست) با قرار دادن `</script><script>…</script>`
  در نام یا متن، از تگ script خارج می‌شود و **کد دلخواه در صفحهٔ عمومی
  (same-origin) اجرا می‌کند** → دزدیدن CSRF/اقدام به‌نام کاربر، فیشینگ و …
  کاربر قربانی صرفاً با بازدید صفحهٔ عمومی آلوده می‌شود.
- **اصلاح**: افزودن ماژول `apps/web/src/lib/json-ld.ts` با تابع
  `jsonLdScript(value)` که پس از `JSON.stringify` کاراکترهای `<`, `>`, `&`,
  `U+2028`, `U+2029` را به شکل `\u003c` و … escape می‌کند، و جایگزینی همهٔ
  کاربردهای `JSON.stringify(...)` در تگ‌های JSON-LD با آن.
- **کاهش ریسک**: افزودن CSP (SEC-03) به‌عنوان دفاع لایه‌ای.
- **نکتهٔ مثبت کاذب**: اگر همهٔ فیلدهای ورودی در بک‌اند `<` را حذف می‌کردند
  این یافته منتفی بود؛ اما بررسی DTO/ValidationPipe نشان می‌دهد فقط
  whitelist/type-check انجام می‌شود و کاراکتر `<` حذف نمی‌شود.

---

### SEC-02 — نبودِ محدودیت نرخ سراسری روی API عمومی (شدت: متوسط)

- **Rule ID**: EXPRESS-AUTH-001 / EXPRESS-DOS-001 / NEXT-DOS-001
- **محل**: `apps/api/src/main.ts` (بدون throttle سراسری)، `apps/api/src/modules/auth/auth.service.ts`
  (تنها محدودیت نرخ موجود، ویژهٔ OTP)، `infra/nginx/locations.inc` (بدون `limit_req`)،
  و اندپوینت سنگین `apps/api/src/modules/seo/seo.controller.ts:8` (`GET /api/seo/sitemap`).
- **شواهد**: هیچ `@nestjs/throttler` نصب نیست؛ Nginx هیچ `limit_req` ندارد.
  `seo/sitemap` در هر فراخوانی همهٔ کسب‌وکارها + تا ۵۰۰۰ پست را از DB می‌خواند
  (بدون کش).
- **اثر**: اسکرپینگ انبوه، سوءاستفاده از منابع و DoS سبک؛ سرویس نقشه/استعلام و
  DB از بیرون با نرخ نامحدود فراخوانی‌شدنی‌اند.
- **اصلاح**: افزودن `limit_req_zone`/`limit_req` در Nginx برای `/api/` با مقادیر
  سخاوتمندانه (تا ترافیک واقعی آسیب نبیند) و کش‌کردن sitemap.
- **کاهش ریسک**: محدودیت نرخ در سطح اپلیکیشن (کلید IP) به‌عنوان لایهٔ دوم.
- **نکتهٔ مثبت کاذب**: اگر محدودیت در CDN/WAF (ArvanCloud) تنظیم شده باشد
  باید در کنسول بررسی شود؛ در کد/کانفیگ مخزن اثری از آن نیست.

---

### SEC-03 — نبودِ Content-Security-Policy روی صفحه‌های HTML (شدت: متوسط)

- **Rule ID**: NEXT-CSP-001 / REACT-CSP-001 / EXPRESS-HEADERS-001
- **محل**: `infra/nginx/locations.inc` (بلوک `location /`) و `apps/web/src/app/layout.tsx`
- **شواهد**: بقیهٔ هدرهای امنیتی موجودند اما `Content-Security-Policy` غایب است.
- **اثر**: نبود لایهٔ دفاعی در برابر XSS؛ به‌ویژه با توجه به SEC-01، اثر XSS
  بدون CSP تشدید می‌شود.
- **اصلاح**: افزودن CSP در Nginx برای HTML با سیاست کارا (شامل
  `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, و allowlist
  میزبان‌های لازم مثل `static.neshan.org` و کاشی‌های نقشه).
- **کاهش ریسک**: CSP مبتنی بر nonce در `apps/web/src/proxy.ts` پیاده شد
  (`script-src`/`style-src` بدون `'unsafe-inline'`).
- **وضعیت فعلی**: Next 16 nonce را به اسکریپت‌های فریم‌ورک می‌دهد و اسکریپت
  تم/JSON-LD هم `nonce={nonce}` می‌گیرند؛ چون nonce رندر پویا می‌خواهد، همهٔ
  مسیرها پویا هستند.

---

### SEC-04 — پیش‌فرض‌های سکرت ناامن در compose/config (شدت: متوسط)

- **Rule ID**: EXPRESS-SESS-002 / NEXT-SECRETS-001
- **محل**: `docker-compose.prod.yml` (`${JWT_SECRET:-change-me-super-secret}`،
  `MINIO_ROOT_PASSWORD:-minioadmin`، …)، `apps/api/src/config/configuration.ts:147`
  (`?? "change-me"`)، `:209`/`:210` (`minioadmin`).
- **شواهد**: بازگشت‌های پیش‌فرض ضعیف؛ فعلاً روی سرور با مقادیر قوی override
  شده‌اند، اما استقرار تازه بدون `.env` با سکرت‌های معروف بالا می‌آید.
- **اثر**: در صورت اشتباه استقرار، جعل توکن/دسترسی به MinIO/DB.
- **اصلاح**: حذف پیش‌فرض‌های حساس و اجبار به تعریف (`:?`) در compose، و در
  production نبودِ مقدار → خطا (fail fast) به‌جای `change-me`.
- **کاهش ریسک**: مستندسازی الزامات `.env` در `docs/deployment-playbook.md`.
- **نکتهٔ مثبت کاذب**: چون `.env` فعلی مقادیر قوی دارد، اثر امروز صفر است.

---

### SEC-05 — مسیر `simulate` استعلام می‌تواند بدون پرداخت، سفارش را PAID کند (شدت: متوسط)

- **Rule ID**: EXPRESS-INPUT-001 (یکپارچگی منطق دامنه)
- **محل**: `apps/api/src/modules/inquiries/my-inquiries.service.ts:424` (`handleCallback`)
  و `apps/api/src/config/configuration.ts` (`inquiry.mode`).
- **شواهد**: در حالت `simulate` پاسخ ارائه‌دهندهٔ استعلام شبیه‌سازی می‌شود؛
  گارد صریحی که در `NODE_ENV=production` استفادهٔ `simulate` را ممنوع کند وجود
  ندارد. مقدار فعلی سرور `live` است.
- **اثر**: در صورت اشتباه‌پیکربندی (مثلاً بازگرداندن پیش‌فرض)، سفارش‌ها بدون
  پرداخت واقعی «پرداخت‌شده» علامت می‌خورند.
- **اصلاح**: در production اگر `INQUIRY_MODE` برابر `live` نباشد، بوت/فراخوانی
  fail کند.
- **نکتهٔ مثبت کاذب**: مقدار سرور فعلاً `live` است.

---

### SEC-06 — پیش‌فرض فعالِ `OTP_DEV_MODE` در محیط غیرتولید (شدت: پایین)

- **Rule ID**: EXPRESS-AUTH-001
- **محل**: `apps/api/src/config/configuration.ts:158`
  (`otpDevMode = OTP_DEV_MODE==="true" || NODE_ENV!=="production"`).
- **اثر**: هر محیط staging/dev که `NODE_ENV=production` نباشد، بایپس OTP دارد.
- **اصلاح**: اجبار `OTP_DEV_MODE=false` در هر محیط اینترنتی، یا کلید جداگانه.
- **نکتهٔ مثبت کاذب**: تولید `OTP_DEV_MODE=false` است.

---

### SEC-07 — استفاده از `$executeRawUnsafe` (شدت: پایین/اطلاعاتی)

- **Rule ID**: EXPRESS-INJECT-001 (بازبینی)
- **محل**: `apps/api/src/modules/notifications/notifications.service.ts:194` و `:203`
- **شواهد**: دو کوئری `UPDATE` بدون هیچ ورودی کاربر (رشتهٔ ثابت) اجرا می‌شوند.
- **اثر**: امروز قابل بهره‌برداری نیست؛ فقط عادت خطرناک است.
- **اصلاح**: تبدیل به `$executeRaw` (tagged template) تا هیچ ورودی‌ای هرگز
  به رشتهٔ SQL نچسبد.
- **نکتهٔ مثبت کاذب**: ورودی کاربر در این کوئری‌ها وجود ندارد (کاذب برای
  «SQLi» ولی درست برای «عادت کد»).

---

### SEC-08 — سبد MinIO با دانلود ناشناس عمومی (شدت: پایین)

- **Rule ID**: EXPRESS-STATIC-001 / NEXT-FILES-001
- **محل**: `docker-compose.prod.yml` → `minio-init` (`mc anonymous set download`).
- **شواهد**: همهٔ اشیای سبد بدون احراز هویت قابل دانلودند.
- **اثر**: امروز فقط تصاویر بازرمزگذاری‌شدهٔ WebP آپلود می‌شود (ریسک محتوا پایین)،
  اما هر شیء آیندهٔ این سبد عمومی می‌شود.
- **اصلاح (انجام‌شده)**: چون MinIO برای سرو بدون امضا نیاز به policy ناشناس دارد،
  سخت‌سازی در لبه انجام شد (`infra/nginx/locations.inc`، `location /minio/`):
  allowlist دقیق مسیر برای دو پیشوند شناخته‌شده (`businesses/<userId>/<uuid>` و
  `ai-ads/<userId>/<uuid>` با پسوندهای تصویری `webp|png|jpg|jpeg|gif` — تا
  آپلودهای قدیمی `.png` هم کار کنند)، مسدودکردن هر متد غیر `GET/HEAD`
  (`limit_except`)، افزودن `X-Content-Type-Options: nosniff` و
  `Content-Security-Policy: default-src 'none'; sandbox` و
  `Cross-Origin-Resource-Policy: same-origin` روی پاسخ‌های شیء، و
  پنهان‌کردن `Server`/`Cache-Control` مینیو.
- **نکتهٔ مثبت کاذب**: چون آپلود فقط WebP بازتولیدشده است، XSS فایل وجود ندارد.

---

### SEC-09 — `SECRETS_KEY` با fallback از `JWT_SECRET` مشتق می‌شود (شدت: پایین)

- **Rule ID**: EXPRESS-SESS-002
- **محل**: `apps/api/src/common/crypto/secret-crypto.service.ts` (fallback به `scryptSync(JWT_SECRET)`).
- **اثر**: وابستگی کلید سکرت‌های پلتفرم به کلید JWT؛ چرخش یکی، دیگری را می‌شکند.
- **اصلاح**: الزام `SECRETS_KEY` در production (fail fast).
- **نکتهٔ مثبت کاذب**: روی سرور فعلی `SECRETS_KEY` ست است.

---

### SEC-10 — HSTS با `includeSubDomains` (شدت: اطلاعی/بدون اقدام)

- **Rule ID**: EXPRESS-HEADERS-001 (توجه)
- **محل**: `infra/nginx/locations.inc:29`
- **اثر**: HSTS قوی است؛ فقط `preload` عملاً لازم نیست و افزودن زیردامنه‌ها
  باید آگاهانه باشد. **تغییری پیشنهاد نمی‌شود** (طبق راهنمای اسکیل، HSTS
  بدون درک کامل باید محافظه‌کارانه باشد).

---

## ۳) نقشهٔ اصلاح (به‌ترتیب و مرحله‌به‌مرحله)

1. **SEC-01** (بالا) — escape JSON-LD در فرانت. *(همین تغییر)*
2. **SEC-03** (متوسط) — افزودن CSP در Nginx.
3. **SEC-02** (متوسط) — `limit_req` در Nginx + کش sitemap.
4. **SEC-04** (متوسط) — حذف پیش‌فرض‌های سکرت ناامن.
5. **SEC-05** (متوسط) — گارد `live` در production.
6. **SEC-07** (پایین) — جایگزینی `$executeRawUnsafe`.

هر اصلاح در یک کامیت مستقل و با به‌روزرسانی `docs/auth-security.md` و
`docs/auth-changelog.md` (در صورت دست‌زدن به هدر/CSRF/نرخ/سکرت) انجام می‌شود.

### وضعیت اجرای اصلاحات

| یافته | شدت | وضعیت | کامیت |
|---|---|---|---|
| SEC-01 (XSS JSON-LD) | بالا | ✅ اصلاح شد | `fix(web): escape JSON-LD to prevent stored XSS` |
| SEC-02 (نبود محدودیت نرخ) | متوسط | ✅ اصلاح شد | `fix(security): add nginx edge rate limiting and sitemap cache` |
| SEC-03 (نبود CSP) | متوسط | ✅ اصلاح شد | `fix(security): add Content-Security-Policy for HTML at nginx` |
| SEC-04 (پیش‌فرض سکرت ناامن) | متوسط | ✅ اصلاح شد | `fix(security): fail-fast on missing prod secrets` |
| SEC-05 (simulate استعلام) | متوسط | ✅ اصلاح شد | `fix(security): fail-fast on simulate inquiry mode` |
| SEC-06 (`OTP_DEV_MODE`) | پایین | ✅ اصلاح شد | همان کامیت SEC-05 |
| SEC-07 (`$executeRawUnsafe`) | پایین | ✅ اصلاح شد | `fix(api): replace $executeRawUnsafe with parameterized $executeRaw` |
| SEC-08 (سبد عمومی MinIO) | پایین | ✅ هاردنینگ لبه انجام شد (allowlist تصویر + منع متد/اسنیف) | `fix(security): harden public MinIO object serving` |
| SEC-09 (`SECRETS_KEY` fallback) | پایین | ✅ در production اجباری شد | همان کامیت SEC-04 |
| SEC-10 (HSTS) | اطلاعی | بدون اقدام (طبق راهنمای اسکیل) | — |

---

## ۵) یافته‌های زیرساخت، سرور و زنجیره‌ی تأمین (تکمیل ۲۰۲۶-۱۲-۲۷)

دور دوم بازبینی، این بار «از بیرون به داخل» و روی محیط واقعی (سرور
`95.38.186.227`، CDN آروان و اسکنرهای معتبر). تفصیل، شواهد و روش بازتولید در
**[`docs/security-hardening.md`](./security-hardening.md)** است.

| شناسه | شدت | عنوان | وضعیت |
| --- | --- | --- | --- |
| SEC-11 | متوسط | اتکای نادرست به `X-Forwarded-For` (IP کاربر گم می‌شد؛ محدودیت نرخ و حسابرسی بی‌اثر) | ✅ اصلاح و راستی‌آزمایی (IP واقعی در `audit_logs`) |
| SEC-12 | متوسط | سرو شدن اپ روی HTTP مستقیم اوریجین (`80/8080/8092`) | ✅ اصلاح (`301` به HTTPS) |
| SEC-13 | متوسط | دورزدن UFW با پورت منتشرشده‌ی داکر (`8092`) | ✅ اصلاح (`DOCKER-USER` + یونیت پایدار) |
| SEC-14 | پایین | افشای `Server: nginx/1.27.5` در لبه‌ی عمومی | ✅ اصلاح (`server_tokens off`) |
| SEC-15 | بالا | نبود fail2ban در برابر بروت‌فورس SSH | ✅ نصب و فعال (۵ بن در دقایق اول) |
| SEC-16 | بالا | ورود ریشه با رمز روی SSH | ✅ اصلاح (`prohibit-password` + بدون رمز) |
| SEC-17 | پایین | ایمیج‌های بدون نسخه‌ی ثابت (`minio:latest`, `registry:2`) | ◻ ثبت‌شده؛ اصلاح با قفل digest |
| SEC-09 | پایین | وابستگی‌های آسیب‌پذیر (npm audit) | ◑ ۲ مورد low رفع؛ باقی ریسک پذیرفته (بخش ۵ سند هاردنینگ) |
| SEC-10 | پایین | JWTهای ابزار محلی `bench/results/*.json` | ◑ مستند و allowlist در `.gitleaks.toml` (هرگز commit نشده) |
| SEC-18 | پایین | SPF نرم (`~all`) + DMARC مانیتور (`p=none`) → جعل ایمیل دامنه | ◻ پیشنهاد اصلاح DNS (`docs/security-testing.md`) |
| SEC-19 | اطلاعی | نبود رکورد `CAA` | ◻ پیشنهاد افزودن |
| SEC-20 | متوسط | BREACH (فشرده‌سازی) روی لبهٔ CDN | ◻ دامنهٔ ArvanCloud؛ مشاهده/تیکت |
| SEC-21 | پایین | سیفرهای منسوخ CBC در TLS 1.2 لبه | ✅ اصلاح‌شده (AEAD-only) |

**خلاصه‌ی ابزارهای اجراشده**: OWASP ZAP baseline، nuclei (+۷۳۴۵ تمپلیت)،
testssl.sh (لبه و اوریجین)، `npm audit`، gitleaks، Trivy، Hadolint و retire.js؛
به‌همراه بازبینی دستی sshd/UFW/unattended-upgrades/داکر. نتیجه‌ی کلی: هیچ
آسیب‌پذیری بحرانی روی سطح حمله‌ی عمومی یافت نشد؛ یافته‌های actionable در جدول
بالا و ریسک‌های باقی‌مانده در `docs/security-hardening.md` (بخش ۵) ثبت شده‌اند.

### نقشه‌ی اصلاح دور دوم (به‌ترتیب اجرا)

1. **SEC-16/SEC-15** (بالا) — سخت‌سازی sshd + بروت‌فورس (سرور).
2. **SEC-13** (متوسط) — محدودسازی پورت اپ به شبکه‌ی داخلی (firewall).
3. **SEC-11** (متوسط) — اصلاح مرز اعتماد XFF در دو لبه.
4. **SEC-12** (متوسط) — منع سرو plaintext در لبه.
5. **SEC-14** (پایین) — پنهان‌کردن نسخه‌ی لبه.
6. **SEC-09/SEC-10** (پایین) — وابستگی‌ها و بهداشت راز در ابزار محلی.
7. **SEC-17** (پایین) — قفل نسخه‌ی ایمیج‌ها (برنامه‌ریزی‌شده).

---

## ۴) منابع مرجع (استاندارد و معتبر)

- OWASP XSS Prevention Cheat Sheet
- OWASP CSRF Prevention Cheat Sheet
- OWASP File Upload Cheat Sheet
- OWASP SSRF Prevention Cheat Sheet
- OWASP HTTP Headers Cheat Sheet
- OWASP Node.js Security Cheat Sheet
- Express «Security Best Practices for Production»
- Node.js «Security Best Practices»
- Next.js Security / CSP / Data Security guides
- React docs (dangerouslySetInnerHTML warning)
