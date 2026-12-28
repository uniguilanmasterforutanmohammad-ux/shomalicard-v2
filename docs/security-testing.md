# گزارش آزمون‌های امنیتی (ابزارهای معتبر + سرور)

تاریخ اجرا: ۲۰۲۶-۱۲-۲۷ · هدف: `https://shomalicard.ir` و میزبان
`95.38.186.227` · مرجع کنترل‌ها و یافته‌ها: `docs/security-hardening.md`

هدف این سند، ثبت **روش، ابزار، فرمان و نتیجه**ی آزمون‌هاست تا هر کس بتواند
همان‌ها را بازتولید کند. ابزارها از پروژه‌های شناختهٔ امنیتی انتخاب شده‌اند
(OWASP ZAP، testssl.sh، ProjectDiscovery/nuclei، gitleaks، Trivy، Hadolint،
retire.js، `npm audit`) و علاوه بر آن، کنترل‌های لبه مستقیماً با `curl` و
`openssl` راستی‌آزمایی شده‌اند.

## ۱) ماتریس ابزارها

| ابزار | پوشش | فرمان (خلاصه) | نتیجه |
| --- | --- | --- | --- |
| OWASP ZAP 2.17.1 (spider + passive + active scan) | XSS/هدر/مسیر/کشف سطح | `zap.sh -cmd -quickurl https://shomalicard.ir -quickout report.json` | اجرا روی سایت زنده (۱۰m24s)؛ ۰ High، ۳ Medium (CSP)، چند Low/Info؛ جزئیات در بخش ۳ |
| nuclei 3.11.1 + ۳۹۱۸ تمپلیت رسمی | CVE/میکس‌کانفیگ/نمایش مسیر | `nuclei -u https://shomalicard.ir -t <templates> -severity critical,high,medium` | ۱۰٬۰۶۸ درخواست/۱۰m57s؛ **۰ یافته**؛ ۵۵ خطا (۴۲۹ محدودیت نرخ خودمان — نتیجهٔ مطلوب) |
| testssl.sh 3.2 (لبهٔ CDN) | TLS/گواهی/هدرهای HTTPS | `testssl.sh --quiet shomalicard.ir:443` | TLS1.2/1.3، HSTS ۳۶۵روزه، HTTP/2، گواهی ECDSA P-256؛ ۱ متوسط (BREACH)، ۱۲ پایین (CBC) |
| testssl.sh 3.2 (اوریجین) | TLS خودمان | `testssl.sh --ssl-native --ip 95.38.186.227 shomalicard.ir:443` | TLS1/1.1 خاموش، 1.2/1.3 فعال؛ زنجیرهٔ گواهی معتبر، ECDSA P-256؛ ۱ متوسط (BREACH)، ۹ پایین (که سیفرهای CBC آن با SEC-21 بسته شد) |
| `npm audit` (GitHub Advisory) | وابستگی‌های npm | `npm audit` / `npm audit --omit=dev` | ۱۰ → ۸ (۲ low رفع شد)؛ باقی‌مانده در ریسک‌های پذیرفته‌شده |
| gitleaks (آخرین نسخه) | راز در کد و تاریخچه | `gitleaks detect --source=. --config=.gitleaks.toml -v` | پاک (پس از اصلاح placeholder مستندات + allowlist ابزار محلی) |
| Trivy 0.77 (misconfig/secret) | Dockerfile و فایل‌های راز | `trivy fs --scanners misconfig,secret .` | misconfig/secret: صفر در مخزن؛ فقط JWTهای gitignored در `bench/results` |
| Hadolint 2.17 | کیفیت/امنیت Dockerfile | `hadolint apps/api/Dockerfile apps/web/Dockerfile` | ۰ نکته |
| retire.js | وابستگی‌های JS آسیب‌پذیر | `npx retire --path apps/web` | ۰ یافته |
| fail2ban 1.1.0 | بروت‌فورس SSH | `fail2ban-client status sshd` | ۵ آی‌پی بن‌شده در دقایق اول (از جمله ~۱۹هزار تلاش) |
| `openssl s_client` | گواهی/پروتکل اوریجین | `openssl s_client -connect 95.38.186.227:443 -servername shomalicard.ir` | TLSv1.3، `Verify return code: 0 (ok)`، CN=shomalicard.ir |

## ۲) راستی‌آزمایی مستقیم کنترل‌ها (سایت زنده)

| کنترل | فرمان | نتیجهٔ دیده‌شده |
| --- | --- | --- |
| هدرهای HTML | `curl -sI https://shomalicard.ir/` | HSTS ۳۶۵روزه + `nosniff` + `DENY` + `Referrer-Policy` + `Permissions-Policy` + CSP؛ بدون `X-Powered-By`؛ `Server: ArvanCloud` |
| هدرهای API | `curl -sI https://shomalicard.ir/api/health` | `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`, `Cache-Control: no-store` |
| CSRF | `POST /api/auth/otp/request` بدون توکن | `403` با پیام «توکن CSRF نامعتبر است» |
| CORS | preflight از `Origin: https://evil.example` | `204`/بدون `Access-Control-Allow-Origin` (Origin نامجاز بازتاب نمی‌شود) |
| محدودیت نرخ | ۲۰۰ درخواست موازی به `/api/**` | `52 × 429` (بقیه ۴۰۴ چون مسیر آزمایشی ناموجود بود) |
| allowlist مینیو | `GET /minio/businesses/x/y/evil.svg` | `404` (فقط پسوند تصویری مجاز است) |
| منع متد نوشتن مینیو | `PUT /minio/businesses/x/y/a.webp` | `403` |
| منع traversal | `/minio/businesses/../../etc/passwd` | `404` |
| منع سرو plaintext | `curl -H "Host: shomalicard.ir" http://95.38.186.227:8092/` | `301` به `https://shomalicard.ir/` |
| بستن مسیر مستقیم اوریجین | `curl http://95.38.186.227:8092/` | timeout (فقط شبکهٔ داخلی مجاز) |
| پنهان‌کردن نسخه | `curl -skI -H "Host: shomalicard.ir" https://95.38.186.227/` | `Server: nginx` (بدون نسخه) |
| سیفر TLS 1.2 اوریجین | `openssl s_client -tls1_2 -cipher ECDHE-ECDSA-AES128-SHA` | `handshake failure` (CBC بسته شد)؛ GCM/CHACHA20 → OK |
| IP واقعی کاربر | پرس‌وجو از `audit_logs` پس از درخواست تست | `5.217.51.147` (به‌جای `172.22.0.1` گیت‌وی داکر) |
| خطای استاندارد | `GET /api/definitely-not-a-route` | JSON یکنواخت با ۴۰۴، بدون stack trace |

## ۳) یافته‌ها و نقشهٔ اقدام

| شناسه | شدت | یافته | اقدام |
| --- | --- | --- | --- |
| SEC-09 | پایین | وابستگی‌های آسیب‌پذیر (۲ low رفع، باقی ریسک پذیرفته) | ✔ / ریسک پذیرفته |
| SEC-10 | پایین | JWTهای ابزار محلی bench (gitignored) | ✔ مستند + allowlist |
| SEC-11 | متوسط | اتکای نادرست XFF | ✔ اصلاح‌شده (IP واقعی بازگشت) |
| SEC-12 | متوسط | سرو plaintext اوریجین | ✔ اصلاح‌شده (۳۰۱) |
| SEC-13 | متوسط | دورزدن UFW با پورت ۸۰۹۲ | ✔ اصلاح‌شده (DOCKER-USER + یونیت) |
| SEC-14 | پایین | افشای نسخهٔ nginx لبه | ✔ اصلاح‌شده |
| SEC-15 | بالا | نبود fail2ban | ✔ اصلاح‌شده |
| SEC-16 | بالا | ورود ریشه با رمز | ✔ اصلاح‌شده |
| SEC-17 | پایین | ایمیج‌های بدون نسخهٔ ثابت | ◻ برنامه‌ریزی‌شده |
| SEC-18 | پایین | ایمیل: `SPF ~all` و `DMARC p=none` (زیرساخت هرزنامه/جعل) | ◻ پیشنهاد: `-all`، `p=quarantine→reject`، تأیید DKIM نزد Chabokan |
| SEC-19 | اطلاعی | نبود رکورد `CAA` | ◻ پیشنهاد: CAA برای Let's Encrypt |
| SEC-20 | متوسط | یافتهٔ BREACH روی لبهٔ CDN (فشرده‌سازی) | در دامنهٔ ArvanCloud؛ مشاهده/تیکت |
| SEC-21 | پایین | سیفرهای منسوخ CBC در TLS 1.2 اوریجین | ✔ اصلاح‌شده (AEAD-only + X25519) |
| SEC-22 | پایین | نبود `nosniff`/HSTS/CORP روی `/_next/static/*`، `/api/` و `/minio/` (الگوی ZAP active) | ✔ اصلاح‌شده (هدرها در همهٔ لوکیشن‌ها صریح ست شدند) |

### یافته‌های پذیرفته‌شدهٔ ZAP (بدون تغییر عمدی)

اسکن فعال ZAP علاوه بر SEC-22، موارد زیر را گزارش کرد که هر یک بررسی و
به‌عنوان تصمیم آگاهانه ثبت شدند:

| یافته | شدت ZAP | دلیل پذیرش |
| --- | --- | --- |
| `CSP: script-src 'unsafe-inline'` | متوسط | ✔ رفع‌شده: CSP مبتنی بر nonce در `apps/web/src/proxy.ts`؛ `'unsafe-inline'` حذف شد. |
| `CSP: style-src 'unsafe-inline'` | متوسط | ✔ رفع‌شده: `style-src` بدون `'unsafe-inline'`؛ استایل inline نشانگرهای نقشه به کلاس CSS منتقل شد. |
| `CSP: Wildcard Directive` | متوسط | `img-src`/`connect-src` شامل `https:` برای کاشی‌های نقشه و تصاویر میزبان‌های متعدد؛ محدودسازی پس از شناسایی کامل میزبان‌ها. |
| `Cookie No HttpOnly Flag` (`sc_csrf`) | پایین | توکن CSRF باید توسط JS خوانده شود (double-submit عمدی و مستند در `docs/auth-security.md`)؛ کوکی‌های نشست `HttpOnly`. |
| `Big Redirect Detected` (`/register`→`/login`) | پایین | ریدایرکت استاندارد بدون افشای داده‌ی حساس. |
| `Content-Type Header Missing`/`User Controllable HTML Attribute` | اطلاعی | پاسخ‌های ریدایرکت بدون بدنه و ورودی‌های غیرقابل‌تزریق؛ نیاز به بررسی دستی ندارد. |

### SEC-18 — جعل ایمیل دامنه (شدت: پایین)

- **شواهد**: `dig +short TXT shomalicard.ir` → `v=spf1 mx ~all`؛
  `dig +short TXT _dmarc.shomalicard.ir` → `v=DMARC1; p=none; ...`؛ رکورد DKIM
  برای سلکتور حدسی یافت نشد.
- **اثر**: با `~all` و `p=none`، مهاجم می‌تواند ایمیل جعلی با دامنهٔ پلتفرم
  بفرستد (فیشینگ؛ مهم‌تر: ایمیل‌های تراکنشی/اطلاع‌رسانی قابل جعل‌اند).
- **اصلاح پیشنهادی** (در پنل DNS): SPF با `-all` (و فهرست دقیق فرستنده‌ها)،
  DMARC با `p=quarantine` و سپس `p=reject` با `rua`، و روشن‌کردن DKIM
  (سلکتور ارائه‌دهندهٔ ایمیل — Chabokan) و راستی‌آزمایی `dkim=pass` در هدرها.

### SEC-19 — نبود CAA (شدت: اطلاعی)

- **اثر**: هر CA می‌تواند گواهی برای دامنه صادر کن؛ تعریف `CAA` صادرکننده‌ها را
  محدود می‌کند.
- **اصلاح پیشنهادی**: `CAA` برای `letsencrypt.org` (و CA معتبر CDN در صورت
  نیاز) و `issuewild` متناسب.

### SEC-20 — BREACH روی لبهٔ CDN (شدت: متوسط، دامنهٔ CDN)

- **شواهد**: testssl روی لبهٔ CDN: «potentially VULNERABLE, gzip deflate br HTTP
  compression detected».
- **اثر**: در حضور پاسخ‌های دارای راز + ورودی مهاجم + فشرده‌سازی، امکان
  نشت تدریجی (نظری). در پلتفرم ما رازها در کوکی `HttpOnly`اند و پاسخ‌ها راز
  درون‌بدنه ندارند؛ فشرده‌سازی برای perf لازم است.
- **کاهش**: `Cache-Control: no-store` روی مسیرهای حساس (هست)، و در صورت
  سختگیری، خاموش‌کردن gzip/br روی همان مسیرها در پنل آروان.

### SEC-22 — هدرهای امنیتی لوکیشن‌های غیرِ `location /` (شدت: پایین)

- **شواهد (ZAP active)**: `https://shomalicard.ir/_next/static/*` و
  `https://shomalicard.ir/api/` بدون `X-Content-Type-Options`/HSTS پاسخ
  می‌دادند؛ ریشه: نگینکس `add_header` را بین لوکیشن‌های خواهر ارث نمی‌دهد.
- **اصلاح**: افزودن `nosniff` + `Cross-Origin-Resource-Policy: same-origin`
  و `Strict-Transport-Security` در بلوک‌های `/_next/static/`، `/api/` و
  `/minio/` در `infra/nginx/locations.inc` و استقرار با
  `scripts/deploy.sh --no-build`.
- **راستی‌آزمایی (اوریجین، با `--resolve`)**: `/_next/static/chunks/*.css`
  → `nosniff` + HSTS + CORP؛ `/api/health` → HSTS؛ `/minio/...` → HSTS.
  نسخهٔ کش‌شدهٔ CDN تا پاک‌سازی/بیلد بعدی هدر قدیمی را نگه می‌دارد (HSTS
  سراسر دامنه است و عملاً بی‌اثر). بازتولید:

  ```bash
  curl -sSI --resolve shomalicard.ir:443:95.38.186.227 \
    "https://shomalicard.ir/_next/static/chunks/<hash>.css" \
    | grep -Ei "x-content-type|strict-transport|cross-origin"
  ```

## ۴) مواردی که در این دور آزموده **نشد** (موجودی برای دور بعد)

- آزمون مجوزدهی با حساب واقعی (IDOR/BOLA روی اندپوینت‌های کسب‌وکار/استعلام
  نیازمند یک حساب آزمون و سناریوی نوشتن است)؛ توصیه: حساب تست اختصاصی +
  نقشهٔ نقش‌ها و اجرای ZAP authenticated scan و تست‌های دستی §۴ ASVS.
- آزمون بزن‌وهجوم منطق دامنه (پرداخت/کیف‌پول/استعلام) با ابزار تخصصی؛ در
  حال حاضر کنترل‌های اصلی (تطبیق مبلغ، تأیید پرداخت، HMAC وبهوک) پیاده‌اند
  اما آزمون عمیق جدا لازم دارد.
- بررسی قواعد WAF/کش در پنل آروان (خارج از مخزن)؛ توصیه: بازبینی سالانه
  تنظیمات پنل و فعال‌سازی WAF مدیریت‌شده.
- آزمون نفوذ اپ موبایل/بله (در صورت وجود) و APIهای طرف سوم
  (ملی‌پیامک/شاهکار/Payping/رهیاب) — نیازمند sandbox اختصاصی هر سرویس.
- مرور مجوزها/لایسنس وابستگی‌ها و SBOM (تولید SBOM با Trivy/Syft در CI).
- تمرین بازگردانی پشتیبان (BCP) و آزمون بازگردانی واقعی.

## ۵) بازتولید

```bash
# وب و API
cd apps/api && npx eslint . --max-warnings=0 && npm test
cd apps/web && npx eslint . --max-warnings=0 && npx tsc --noEmit && npm run build
# وابستگی/راز/کانتینر
npm audit --omit=dev ; npm audit
docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:latest detect \
  --source=/repo --config=/repo/.gitleaks.toml --no-git -v
hadolint apps/api/Dockerfile apps/web/Dockerfile
# لبه/TLS
curl -sI https://shomalicard.ir/ | grep -Ei "content-security-policy|strict-transport|x-frame|referrer|permissions|x-powered"
./testssl-full/testssl.sh --quiet shomalicard.ir:443
openssl s_client -connect 95.38.186.227:443 -servername shomalicard.ir </dev/null | grep -E "Protocol|Cipher|Verify"
# سرور
ssh root@95.38.186.227 'fail2ban-client status sshd; sshd -T | grep -E "permitrootlogin|passwordauthentication"; iptables -S DOCKER-USER; ufw status verbose'
```

> خروجی خام ZAP/nuclei/testssl در
> [`docs/security-testing/`](./security-testing/README.md) بایگانی و ضمیمه
> شده است؛ خلاصه و تحلیل یافته‌ها در همین سند است.

## ۶) اسکن هدر/سئو/پرفورمنس ۲۰۲۶-۱۲-۲۸

اسکن دامنه (۴۹ تست: ۳۹ موفق، ۵ ناموفق، ۵ هشدار) روی `https://shomalicard.ir`.

| یافته | شدت | تصمیم |
| --- | --- | --- |
| `CSP: unsafe-inline` | هشدار | ✔ رفع‌شده: CSP مبتنی بر nonce در `apps/web/src/proxy.ts` (بدون `'unsafe-inline'`). |
| `Cross-Origin-Opener-Policy` غایب | قرمز | ✔ اصلاح‌شده: `same-origin` در `infra/nginx/locations.inc` (بلوک HTML). |
| `/.well-known/security.txt` غایب | قرمز | ✔ اصلاح‌شده: `infra/nginx/security.txt` + `location = /.well-known/security.txt`. |
| `og:image` ناقص | هشدار | ✔ اصلاح‌شده: `apps/web/public/og-image.png` (۱۲۰۰×۶۳۰) + `openGraph.images`/`twitter.images` در `apps/web/src/app/layout.tsx`. |
| اسکریپت مسدودکنندهٔ رندر (`/_next/static/chunks/*.js`) | قرمز | کاذب: `noModule` (پلی‌فیل مرورگرهای قدیمی)؛ مرورگرهای مدرن اجرا نمی‌کنند. |
| تصاویر بدون `width/height` | قرمز | ✔ اصلاح‌شده: همهٔ `<img>`های `apps/web/src` ابعاد گرفتند. |
| تصاویر بدون `loading=lazy` | قرمز | ✔ اصلاح‌شده: تصاویر فهرست/کارت `loading="lazy" decoding="async"`؛ پیش‌نمایش‌های آپلود eager. |
| TTFB ۱۵۹۱ms | هشدار | ✔ بهبود: `serverGetPublic` (کش Data Cache ۶۰ث) + کش درون‌حافظه‌ای ۳۰ث در `HomeSectionsService`. |
| HTML ۱۰۴KB | هشدار | ✔ بهبود: محدودکردن `homeBusinessCardSelect` به فیلدهای کارت صفحهٔ اصلی. |
| JS ۴۴۵KB | هشدار | ◻ جزئی: `SupportWidget` با `next/dynamic` جدا شد؛ بخش عمده فریم‌ورک (react-dom/next) است. |

```bash
curl -sI https://shomalicard.ir/ | grep -Ei "cross-origin-opener|cross-origin-resource"
curl -s  https://shomalicard.ir/.well-known/security.txt
curl -s  https://shomalicard.ir/ | grep -Eo '<meta property="og:image"[^>]*>'
curl -sI https://shomalicard.ir/ | grep -i content-security-policy   # باید nonce داشته باشد و unsafe-inline نداشته باشد
```
