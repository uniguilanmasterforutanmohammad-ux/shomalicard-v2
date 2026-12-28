# مرجع احراز هویت، کوکی و امنیت (As-Built)

این سند **وضعیت فعلی** احراز هویت، نشست، کوکی‌ها و لایه‌های امنیتی پروژه را
دقیق و کامل ثبت می‌کند تا هر ایجنت/توسعه‌دهنده بدون حدس‌زدن بداند چه چیزی
پیاده شده است.

> 🔒 **قانون طلایی (اجباری):** هر تغییر یا اصلاح در هر یک از موارد این سند
> باید در همان تغییر:
> 1. در همین فایل به‌روزرسانی شود، و
> 2. یک ردیف جدید در `docs/auth-changelog.md` ثبت شود (تاریخ، خلاصه، فایل‌ها).
>
> این کار برای هر تغییر امنیتی، کوکی، توکن، OTP، محدودیت نرخ، گارد، هدر،
> CSRF و نشست الزامی است. اگر تغییری این موارد را دست می‌زند ولی ثبت نشده،
> تغییر ناتمام است.
>
> 🔁 **راهنمای قابل‌انتقال:** اگر جریان احراز هویت ایمن‌تر یا کامل‌تر شد
> (کانال جدید، قواعد نشست/CSRF/محدودیت نرخ، قرارداد جدید ارائه‌دهنده یا کلید
> محیطی تازه)، در همان تغییر `docs/otp-auth-integration.md` هم به‌روزرسانی
> شود تا از پیاده‌سازی واقعی عقب نماند.

های مرتبط: راه‌اندازی یک‌بارهٔ جریان OTP برای سایت‌های دیگر در
`docs/otp-auth-integration.md`؛ پیاده‌سازی as-built کلید عبور (Passkey) در
`docs/passkey-auth.md` و راهنمای قابل‌انتقال آن در
`docs/passkey-agent-guide.md`.

---

## ۰) خلاصه

- ورود/ثبت‌نام فقط با **OTP** انجام می‌شود (بدون رمز عبور برای کاربران).
- **ثبت‌نام اولیه فقط با شماره موبایل** انجام می‌شود؛ هر ورود موفق با موبایل =
  ثبت‌نام خودکار. **ایمیل** فقط برای ورود کاربرانی فعال است که از قبل ایمیل
  خود را در پروفایل (با OTP) ثبت کرده‌اند؛ ورود با ایمیل برای کاربر جدید
  حسابی نمی‌سازد.
- موبایل: ابتدا **بله (سفیر)**، در صورت نبود بله → **پیامک (ملی‌پیامک)**.
- دکمه‌های ورود/عضویت با بله در رابط کاربری، آیکون رنگی بله را نشان می‌دهند؛
  این تغییر صرفاً نمایشی است و منطق OTP، کانال ارسال و امنیت را تغییر نمی‌دهد.
- ایمیل: **SMTP چابکان**.
- **کلید عبور (Passkey / WebAuthn):** روش ورود/ثبت تکمیلی اضافه شده است
  (`@simplewebauthn/*`). ثبت کلید فقط پس از کد پیامکی **تازه و مخصوص عملیات**
  انجام می‌شود. تحویل کد با `PASSKEY_SMS_MODE` دو حالت دارد: `otp` (پیش‌فرض؛
  سرویس OTP آمادهٔ ملی‌پیامک + ورود دستی کد، سازگار با Safari/Chrome/دسکتاپ)
  و `webotp` (اختیاری؛ خط WebOTP + خواندن خودکار در Chrome اندروید، بدون فیلد
  ورود دستی). ورود با Passkey از کلیدهای قابل‌کشف و استاندارد WebAuthn (از
  جمله QR بین‌دستگاهی) استفاده می‌کند؛ علاوه بر آن یک **QR اختصاصی سایت
  (handoff)** به‌عنوان جایگزین بدون بلوتوث برای وقتی hybrid استاندارد شکست
  می‌خورد اضافه شده است. جزئیات در `docs/passkey-auth.md`.
- **SMS جایگزین باقی می‌ماند:** تا وقتی ورود پیامکی فعال است، امنیت کل حساب
  همچنان به امنیت همان مسیر (SIM-swap/OTP) هم وابسته است.
- نشست: **JWT دوتایی** (اکسس کوتاه + رفرش چرخشی) در کوکی‌های HttpOnly.
- محافظت‌ها: CSRF، بررسی Origin، هدرهای امنیتی، محدودیت نرخ، هش OTP،
  باطل‌سازی نشست، بلاک فوری کاربر.

---

## ۱) متغیرهای محیطی

منبع حقیقت: `apps/api/src/config/configuration.ts` و نمونهٔ آن در `.env.example`.

> 🔐 **سیاست production (fail-fast):** در `NODE_ENV=production` کلیدهای
> `JWT_ACCESS_SECRET`، `JWT_REFRESH_SECRET`، `OTP_PEPPER`، `MINIO_ROOT_PASSWORD`
> و `SECRETS_KEY` **الزامی‌اند**؛ نبودشان باعث خطای بوت می‌شود و `docker-compose.prod.yml`
> هم با `:?` عدم‌وجودشان را رد می‌کند. `SecretCryptoService` نیز بدون `SECRETS_KEY`
> در production از مشتق‌گیری از `JWT_SECRET` خودداری می‌کند.

| کلید | معنی | پیش‌فرض |
|---|---|---|
| `JWT_SECRET` / `JWT_ACCESS_SECRET` | کلید امضای اکسس‌توکن | dev: `change-me`؛ **production: الزامی (بدون پیش‌فرض)** |
| `JWT_REFRESH_SECRET` | کلید امضای رفرش‌توکن | dev: `<JWT_SECRET>:refresh`؛ **production: الزامی** |
| `JWT_ACCESS_TTL_SECONDS` | عمر اکسس‌توکن | `900` |
| `JWT_REFRESH_TTL_SECONDS` | عمر رفرش‌توکن | `2592000` |
| `JWT_EXPIRES_IN` | `signOptions.expiresIn` | `15m` |
| `AUTH_COOKIE_SECURE` | ارسال کوکی فقط روی HTTPS | `docker-compose.prod.yml`: `true` (dev: `false`) |
| `AUTH_COOKIE_DOMAIN` | دامنه کوکی (مثلاً `.example.com`) | خالی |
| `APP_ORIGIN` | Originهای مجاز (CSRF/CORS)، کاما-جدا (پروداکشن: `https://shomalicard.ir,https://www.shomalicard.ir`) | localhost |
| `OTP_PEPPER` | فلفل هش کد OTP | dev: `<JWT_SECRET>`؛ **production: الزامی** |
| `OTP_DEV_MODE` | برگرداندن کد در پاسخ (فقط تست) | dev: بسته به NODE_ENV؛ **production: اجباراً `false` (وگرنه بوت خطا می‌دهد)** |
| `OTP_REQUEST_PHONE_LIMIT` | سقف درخواست به‌ازای هر موبایل | `10` |
| `OTP_REQUEST_IP_LIMIT` | سقف درخواست به‌ازای هر IP | `60` |
| `OTP_VERIFY_IP_LIMIT` | سقف تأیید به‌ازای هر IP | `60` |
| `OTP_RATE_WINDOW_SECONDS` | پنجره محدودیت نرخ | `600` |
| `PASSKEY_RP_ID` | دامنهٔ ثبت‌شدهٔ WebAuthn (بدون scheme/مسیر) | مشتق از `PASSKEY_ORIGINS`؛ **production: دامنهٔ واقعی الزامی** |
| `PASSKEY_RP_NAME` | نام نمایشی RP | `شمالی‌کارت` |
| `PASSKEY_ORIGINS` | Originهای مجاز WebAuthn (کاما-جدا) | `APP_ORIGIN`؛ **production: فقط `https`** |
| `PASSKEY_WEBOTP_DOMAIN` | دامنهٔ خط آخر WebOTP (`@domain #code`) | برابر `PASSKEY_RP_ID` |
| `PASSKEY_SMS_MODE` | حالت تحویل کد فعال‌سازی: `otp` (سرویس OTP آماده + ورود دستی) یا `webotp` (خط WebOTP + خواندن خودکار) | `otp` |
| `PASSKEY_OTP_WITH` | شناسهٔ رکورد OTP ملی‌پیامک مخصوص Passkey در حالت `otp` | خالی (fallback: `MELIPAYAMAK_OTP_WITH`) |
| `PASSKEY_SMS_BODY_ID` | (فقط `webotp`) شناسهٔ قالب خط خدماتی برای پیامک افزودن کلید (خالی = متن آزاد `SMS_SEND_URL`) | خالی |
| `PASSKEY_DELETE_SMS_BODY_ID` | (فقط `webotp`) شناسهٔ قالب پیامک حذف کلید | برابر `PASSKEY_SMS_BODY_ID` |
| `PASSKEY_CHALLENGE_TTL_SECONDS` | عمر challenge ثبت/ورود | `300` |
| `PASSKEY_CODE_TTL_SECONDS` | عمر کد پیامکی مخصوص Passkey | `120` |
| `PASSKEY_GRANT_TTL_SECONDS` | عمر مجوز ثبت پس از تأیید کد | `300` |
| `PASSKEY_HANDOFF_TTL_SECONDS` | عمر QR handoff (لپ‌تاپ → گوشی) | `180` |
| `PASSKEY_REQUEST_LIMIT` | سقف درخواست کد به‌ازای هر کاربر | `5` |
| `PASSKEY_VERIFY_LIMIT` | سقف تأیید/حذف به‌ازای هر کاربر | `10` |
| `PASSKEY_LOGIN_LIMIT` | سقف ورود به‌ازای هر IP | `20` |
| `PASSKEY_HANDOFF_LIMIT` | سقف شروع handoff به‌ازای هر IP | `30` |
| `PASSKEY_HANDOFF_POLL_LIMIT` | سقف poll وضعیت handoff به‌ازای هر IP | `600` |
| `PASSKEY_RATE_WINDOW_SECONDS` | پنجره محدودیت نرخ Passkey | `600` |
| `MELIPAYAMAK_OTP_URL` | اندپوینت کد آماده ملی‌پیامک | خالی |
| `MELIPAYAMAK_OTP_WITH` | شناسهٔ رکورد OTP در کنسول (پارامتر `with`، فقط برای حساب‌های چندرکوردی) | خالی |
| `MELIPAYAMAK_SHARED_URL` | اندپوینت خط خدماتی اشتراکی ملی‌پیامک (اعلان‌های پیامکی با `bodyId`) | خالی |
| `SMS_TIMEOUT_MS` | تایم‌اوت درخواست پیامک | `15000` |
| `BALE_ENABLED` | فعال‌سازی بله | خودکار اگر کلید+botId باشد |
| `BALE_API_ACCESS_KEY` | کلید سفیر بله | خالی |
| `BALE_BOT_ID` | شناسه عددی بازوی بله | خالی |
| `BALE_SAFIR_URL` | اندپوینت سفیر | `https://safir.bale.ai/api/v3/send_message` |
| `BALE_TIMEOUT_MS` | تایم‌اوت سفیر | `15000` |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_SECURE` | SMTP چابکان | `587` / `false` |
| `MAIL_USER` / `MAIL_PASSWORD` | اعتبار SMTP | خالی |
| `MAIL_FROM` / `MAIL_FROM_NAME` | فرستنده ایمیل | `<MAIL_USER>` / `شمالی‌کارت` |
| `SECRETS_KEY` | کلید base64 ۳۲ بایتی برای رمزنگاری برگشت‌پذیر سکرت‌های شخص‌ثالث (اعتبارنامه‌های رهیاب) | خالی (مشتق از `JWT_SECRET`) |
| `PUBLIC_BASE_URL` | آدرس عمومی این استقرار برای ساخت آدرس وبهوک | اولین `APP_ORIGIN` |
| `RAHYAB_BASE_URL` | آدرس پایهٔ API رهیاب برای اتصال‌های جدید فروشگاه | `https://delivery.shomalicard.ir/api/v1` |

> نکته: مقادیر محرمانه فقط در `.env` (gitignored) نگه داشته می‌شوند و در
> `.env.example` صرفاً نام کلیدها ثبت می‌شود.

---

## ۲) جریان ورود

### ۲-۱) موبایل

1. `POST /api/auth/otp/request` با `{ phone, role, channel? }`
   - `channel` اختیاری: `"bale"` (پیش‌فرض) یا `"sms"`.
   - شماره با `normalizeIranMobile` به `09xxxxxxxxx` نرمال می‌شود.
2. اگر `channel=bale`: کد ۵ رقمی محلی ساخته می‌شود و با سفیر بله می‌رود.
   - موفق → `{ sent:true, channels:["bale"], expiresIn:120 }`
   - نبودِ کاربر بله → `{ sent:false, notBaleUser:true }` و کاربر باید
     دکمه «ارسال با پیامک» بزند (`channel:"sms"`).
3. اگر `channel=sms`: ملی‌پیامک کد را تولید/ارسال و برمی‌گرداند؛ هش ذخیره می‌شود.
   - اگر پاسخ ملی‌پیامک `{"status":"ارسال نشده"}` باشد، ارسال انجام نشده و
     خطای «ارسال پیامک ناموفق بود، دوباره تلاش کنید» برمی‌گردد. رایج‌ترین علت
     **کمبود اعتبار پنل** یا غیرفعال‌بودن سرویس OTP در کنسول است؛ جزئیات
     عیب‌یابی در `docs/sms-melipayamak.md`.
4. `POST /api/auth/otp/verify` با `{ phone, code, role }` → صدور نشست.

### ۲-۲) ایمیل

1. `POST /api/auth/email/otp/request` با `{ email, role }`
   - ایمیل trim و lowercase می‌شود؛ اعتبارسنجی با `@IsEmail`.
   - **ثبت‌نام با ایمیل غیرفعال است:** اگر کاربری با این ایمیل وجود نداشته
     باشد (و `deletedAt` نداشته باشد) درخواست با `401` و پیام «ورود با ایمیل
     فقط برای کاربرانی ممکن است که ایمیل خود را در پروفایل ثبت کرده‌اند…» رد
     می‌شود. برای `role=ADMIN` پیام «ورود ادمین با این ایمیل مجاز نیست» است.
   - کد ۵ رقمی محلی ساخته و با SMTP چابکان ارسال می‌شود.
2. `POST /api/auth/email/otp/verify` با `{ email, code, role }` → صدور نشست.
   - `resolveAccount` برای ایمیل هرگز کاربر نمی‌سازد؛ نبود کاربر → `401`.

### ۲-۳) قواعد مشترک ورود

- نقش‌ها: `USER` | `BUSINESS` | `ADMIN` (`AUTH_ROLES`).
- برای `role=ADMIN`، کاربر باید از قبل وجود داشته و `role=ADMIN` باشد؛
  در غیر این صورت `401`.
- اگر کاربر معلق باشد (`status=SUSPENDED`) → `401` با پیام «حساب کاربری شما
  مسدود شده است».
- کاربر جدید فقط در مسیر **موبایل** با `role:"USER"` و `status:"ACTIVE"` ساخته
  می‌شود و `fullName` اولیه برابر شماره است. مسیر ایمیل کاربر جدید نمی‌سازد.
- در هر ورود `lastLoginAt` به‌روزرسانی می‌شود.

### ۲-۴) ثبت/تغییر ایمیل کاربر (احرازشده)

- `POST /api/users/me/email/otp/request` با `{ email }` (نیازمند نشست):
  - ایمیل trim و lowercase می‌شود؛ اعتبارسنجی با `@IsEmail`.
  - اگر همان ایمیل فعلی باشد یا متعلق به کاربر دیگری باشد → `400`.
  - کد ۵ رقمی محلی ساخته و با SMTP ارسال می‌شود؛ در `OTP_DEV_MODE=true`
    `devCode` برمی‌گردد.
- `POST /api/users/me/email/otp/verify` با `{ email, code }`:
  - کد با اسکوپ `email-change:{userId}` بررسی و مصرف می‌شود (جدا از OTP ورود).
  - پس از موفقیت `User.email` به‌روزرسانی و پروفایل برگردانده می‌شود.
  - یکتایی ایمیل دوباره در لحظهٔ ثبت بررسی می‌شود (`P2002` → `400`).
- کلید Redis این جریان: `otp:email-change:{userId}:{email}`.

### ۲-۵) کلید عبور (Passkey / WebAuthn)

جزئیات کامل as-built در `docs/passkey-auth.md`. خلاصه:

- **پیشنهاد:** پس از تأیید موفق OTP توسط سرور، اگر حساب Passkey ندارد و پیشنهاد
  را ندیده/رد نکرده باشد، پاسخ verify فیلد `passkeyPrompt: true` دارد و
  فرانت‌اند پاپ‌آپ را یک‌بار نشان می‌دهد (`passkeyPromptSeenAt` /
  `passkeyPromptDismissedAt`). با نمایش پاپ‌آپ پیامکی ارسال نمی‌شود.
- **ثبت کلید (دو حالت `otp`/`webotp`):** فقط پس از کلیک «فعال‌سازی کلید عبور»،
  `POST /api/auth/passkey/register/request` کد پیامکی تازه و مخصوص همین عملیات
  را به شمارهٔ تأییدشدهٔ حساب می‌فرستد (نه شمارهٔ کلاینت). در حالت `otp`
  (پیش‌فرض) از `MELIPAYAMAK_OTP_URL` استفاده می‌شود و کاربر کد ۵ رقمی را دستی
  وارد می‌کند؛ در حالت `webotp` کد با خط WebOTP ارسال و در Chrome اندروید
  خودکار خوانده می‌شود (Safari آیفون پیام محدودیت صریح می‌بیند). سپس
  `register/options` (مصرف اتمی کد + `generateRegistrationOptions` با
  `residentKey:"required"`, `userVerification:"required"`,
  `attestationType:"none"`, `excludeCredentials`) و `register/verify`
  (`verifyRegistrationResponse` با origin/RP مورد اعتماد و
  `requireUserVerification:true`) کلید را ذخیره می‌کند.
- **ورود:** `POST /api/auth/passkey/login/options` (عمومی) گزینه‌های
  `allowCredentials: []` + `userVerification:"required"` می‌سازد و challenge را
  به کوکی bind مرورگر `sc_webauthn` گره می‌زند؛ `login/verify` با
  `verifyAuthenticationResponse` اعتبارسنجی، شمارنده را طبق خروجی کتابخانه
  به‌روز و نشست تازه را از مسیر استاندارد `issueSessionForUser` صادر می‌کند.
  حساب از credential تأییدشده تعیین می‌شود و خطای ورود عمومی است.
- **ورود با QR اختصاصی سایت (handoff):** برای وقتی hybrid استاندارد مرورگر
  شکست می‌خورد. لپ‌تاپ با `POST /api/auth/passkey/handoff/start` یک
  `handoffId` عمومی (در QR) و `secret` خصوصی (در کوکی HttpOnly `sc_handoff`)
  می‌گیرد؛ گوشی با اسکن QR صفحهٔ `/login/handoff/{id}` را باز و با Passkey
  محلی خود تأیید می‌کند (`.../options` + `.../verify`)؛ لپ‌تاپ با
  `GET .../status` و کوکی `sc_handoff` رکورد یک‌بارمصرف را claim و نشست می‌گیرد.
  `handoffId` به‌تنهایی نشست نمی‌دهد؛ challenge مقید به `handoffId` است؛
  approve/claim با Lua اتمی؛ محدودیت نرخ start/poll؛ CSRF روی POSTها؛ رویداد
  `auth.passkey.handoff.approve`. این جریان استاندارد WebAuthn بین‌دستگاهی
  نیست و جایگزین ساخت اولین Passkey هم نیست.
- **مدیریت:** `GET /api/users/me/passkeys`، حذف با کد پیامکی تازه
  (`POST .../:id/delete/request` و `DELETE .../:id`)؛ تنظیمات ← امنیت در
  `/dashboard/profile#security`.
- **SMS جایگزین:** حذف نشده است؛ امنیت کل حساب همچنان به امنیت مسیر SMS وابسته
  است.

---

## ۳) کد یکبارمصرف (OTP)

- طول کد: **۵ رقم**؛ TTL: **۱۲۰ ثانیه**؛ حداکثر تلاش: **۵**.
- کلید Redis: `otp:{role}:{identifier}` (identifier = موبایل نرمال یا ایمیل).
- مقدار: `{ hash, attempts }`.
- هش: `HMAC-SHA256(OTP_PEPPER, "{role}:{identifier}:{code}")` → hex. کد خام
  هرگز ذخیره یا لاگ نمی‌شود.
- مقایسه با `timingSafeEqual`.
- در هر تلاش اشتباه `attempts++`؛ در رسیدن به ۵، کلید حذف می‌شود. پس از
  تأیید موفق هم کلید حذف می‌شود.
- در `OTP_DEV_MODE=true` کد در فیلد `devCode` پاسخ برمی‌گردد (فقط تست؛ در
  پروداکشن ممنوع).

**محدودیت نرخ لبه (Nginx، دفاع DoS/brute-force):** در `infra/nginx/nginx.conf`
دو ناحیه تعریف شده و در `infra/nginx/locations.inc` اعمال می‌شوند؛ کلید آن‌ها
IP واقعی کاربر است (چون `real_ip` از رنج‌های CDN آروان مقدار `$remote_addr`
را بازنویسی می‌کند):

| مسیر | ناحیه | نرخ | burst |
|---|---|---|---|
| `/api/**` | `api_general` | 30r/s | 60 |
| `/api/auth/**` | `api_auth` | 3r/s | 12 |

پاسخ عبور از سقف، `429` است (`limit_req_status 429`).

**محدودیت نرخ** (`enforceRateLimit`، کلیدها با `incr`+`expire`):

| کلید | سقف | پنجره |
|---|---|---|
| `otp:req:phone:{phone}` | `OTP_REQUEST_PHONE_LIMIT` | `OTP_RATE_WINDOW_SECONDS` |
| `otp:req:email:{email}` | `OTP_REQUEST_PHONE_LIMIT` | همان |
| `otp:req:ip:{ip}` | `OTP_REQUEST_IP_LIMIT` | همان |
| `otp:verify:ip:{ip}` | `OTP_VERIFY_IP_LIMIT` | همان |
| `otp:email-change:req:user:{userId}` | `OTP_REQUEST_PHONE_LIMIT` | همان |
| `otp:email-change:verify:user:{userId}` | `OTP_VERIFY_IP_LIMIT` | همان |

عبور از سقف → `429` با پیام فارسی.

---

## ۴) نشست و کوکی‌ها

منبع: `apps/api/src/common/auth/auth.constants.ts`،
`apps/api/src/modules/auth/auth-cookies.service.ts`.

| کوکی | محتوا | Path | HttpOnly | Secure | SameSite | Max-Age |
|---|---|---|---|---|---|---|
| `sc_access` | JWT اکسس | `/` | ✅ | در پروداکشن | `lax` | `JWT_ACCESS_TTL_SECONDS` |
| `sc_refresh` | JWT رفرش | `/api/auth` | ✅ | در پروداکشن | `lax` | `JWT_REFRESH_TTL_SECONDS` |
| `sc_webauthn` | شناسهٔ bind challenge ورود Passkey | `/api/auth/passkey` | ✅ | در پروداکشن | `lax` | `PASSKEY_CHALLENGE_TTL_SECONDS` |
| `sc_handoff` | secret خصوصی handoff QR (فقط لپ‌تاپ شروع‌کننده) | `/api/auth/passkey` | ✅ | در پروداکشن | `lax` | `PASSKEY_HANDOFF_TTL_SECONDS` |
| `sc_csrf` | توکن CSRF (64 hex) | `/` | ❌ (JS باید بخواند) | در پروداکشن | `lax` | ۲۴ ساعت |

- در صورت تنظیم `AUTH_COOKIE_DOMAIN`، به همهٔ کوکی‌ها اضافه می‌شود.
- **اکسس‌توکن:** HS256، payload
  `{ sub, email, role, typ:"access", jti, sid }`.
- **رفرش‌توکن:** کلید جدا (`JWT_REFRESH_SECRET`)، payload
  `{ sub, role, typ:"refresh", jti, sid }`.
- `sid` شناسهٔ پایدار یک **نشست** (دستگاه/مرورگر) است؛ در چرخش توکن ثابت
  می‌ماند تا نشست‌ها قابل فهرست‌شدن و ابطال جداگانه باشند.
- رکورد رفرش در Redis: `refresh:{jti}` =
  `{ userId, hash(refreshToken), sid, createdAt, lastUsedAt, ip, userAgent }`،
  و مجموعه `refresh:user:{userId}` شامل jtiها.
- **ابطال فوری نشست:** `JwtStrategy` در هر درخواست بررسی می‌کند که `sid`
  اکسس‌توکن هنوز در `refresh:user:{userId}` باشد؛ اگر نشست باطل شده باشد
  پاسخ `401` برمی‌گردد (بدون نیاز به انتظار برای انقضای اکسس‌توکن).
- **چرخش (Rotation):** در هر `POST /api/auth/refresh` توکن قدیمی حذف و جفت
  جدید صادر می‌شود. اگر توکنی که قبلاً استفاده شده دوباره بیاید →
  `revokeAll(userId)` همهٔ نشست‌ها باطل می‌شود.
- `POST /api/auth/logout` توکن رفرش را باطل و کوکی‌ها را پاک می‌کند.
- مسیرهای نشست: `GET /api/auth/me`، `POST /api/auth/refresh`،
  `POST /api/auth/logout`، `GET /api/auth/csrf`.
- **نشست‌های من (کاربر):**
  - `GET /api/users/me/sessions` فهرست نشست‌های فعال کاربر را با
    `createdAt`، `lastUsedAt`، `ip`، `userAgent` و نشان `isCurrent` برمی‌گرداند.
  - `DELETE /api/users/me/sessions/:sid` یک نشست را باطل می‌کند؛ اگر نشست
    فعلی باشد کوکی‌های احراز هویت هم پاک می‌شوند.
  - `DELETE /api/users/me/sessions` همهٔ نشست‌های کاربر را باطل و کوکی‌ها را
    پاک می‌کند.
  - ابطال‌ها با رویدادهای `auth.session.revoke` و `auth.session.revoke_all`
    در تاریخچهٔ سیستم ثبت می‌شوند.

---

## ۵) CSRF

منبع: `apps/api/src/common/security/security.middleware.ts`.

- برای متدهای **غیر امن** (`POST/PUT/PATCH/DELETE`):
  1. اگر هدر `Origin` وجود داشته باشد، باید در `APP_ORIGIN` باشد (وگرنه ۴۰۳).
  2. هدر `x-csrf-token` باید با کوکی `sc_csrf` برابر باشد (مقایسه timing-safe).
- کوکی `sc_csrf` در صورت نبود/نامعتبر بودن (الگوی `^[a-f0-9]{64}$`) با
  `randomBytes(32)` تولید می‌شود.
- فرانت‌اند (`apps/web/src/lib/api.ts`) پیش از درخواست‌های تغییردهنده،
  `/api/auth/csrf` را صدا می‌زند و هدر را ست می‌کند.
- **استثنای CSRF:** مسیرهای `/api/store/delivery/webhook/*` از بررسی CSRF
  معاف‌اند (`CSRF_EXEMPT_PREFIXES` در `security.middleware.ts`)، چون
  درخواست‌ها از سرور رهیاب می‌آیند و نه از مرورگر؛ اصالت آن‌ها با امضای
  HMAC وبهوک تأیید می‌شود، نه با کوکی نشست.

---

## ۶) هدرهای امنیتی، CORS و پروکسی

هدرهای هر پاسخ (`security.middleware.ts`):

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`
- `Cache-Control: no-store`

**صفحه‌های HTML (Next.js):** چون `security.middleware.ts` فقط پاسخ‌های API را
می‌بیند، محافظت صفحه‌های HTML در لبه (Nginx، بلوک `location /` در
`infra/nginx/locations.inc`) اعمال می‌شود:

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Cross-Origin-Opener-Policy: same-origin`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
- `Content-Security-Policy` (توسط `apps/web/src/proxy.ts` با nonce تازه در هر
  درخواست): `default-src 'self'; base-uri 'self'; object-src 'none';
  frame-ancestors 'none'; form-action 'self'; script-src 'self' 'nonce-<per-request>'
  'strict-dynamic' https://static.neshan.org; style-src 'self' 'nonce-<per-request>'
  https://static.neshan.org; img-src 'self' data: blob: https:; font-src 'self' data:;
  connect-src 'self' https:; worker-src 'self' blob:; manifest-src 'self'`

نکتهٔ CSP: سیاست مبتنی بر nonce است و `'unsafe-inline'` ندارد. Next.js خودش
nonce را به اسکریپت‌های فریم‌ورک می‌دهد؛ اسکریپت تم (`layout.tsx`) و JSON-LDها
`nonce={nonce}` می‌گیرند. چون nonce نیازمند رندر پویاست، همهٔ مسیرها پویا شدند.
`static.neshan.org` میزبان SDK نقشه است (با `'strict-dynamic'` اسکریپت پویا مجاز
است). هدر CSP در nginx ست نمی‌شود تا دو سیاست هم‌زمان تداخل نکنند.

نکته: برای صفحه‌های HTML مقدار `geolocation=(self)` است (نه `()`)، چون
انتخابگر موقعیت نقشه در ویزارد کسب‌وکار به موقعیت‌یابی نیاز دارد.
`Cross-Origin-Opener-Policy: same-origin` روی HTML هم ست می‌شود (جداسازی
opener/tabnabbing). جریان پرداخت (popup با `about:blank` که سپس به درگاه
می‌رود) به `window.opener` وابسته نیست — والد وضعیت را با polling از API
می‌خواند — پس COOP آن را نمی‌شکند.

**پنهان‌کردن فریم‌ورک (`X-Powered-By`):** در هر دو لایه غیرفعال است —
`app.disable("x-powered-by")` در Express (`apps/api/src/main.ts`) و
`poweredByHeader: false` در Next.js (`apps/web/next.config.ts`)؛ Nginx هم با
`proxy_hide_header X-Powered-By` در لبه حذفش می‌کند و `server_tokens off` نسخهٔ
Nginx را پنهان می‌کند. هدرهای منسوخ `X-XSS-Protection` و
`Content-Security-Policy: upgrade-insecure-requests` که در پاسخ HTML دیده
می‌شوند از CDN آروان می‌آیند، نه از origin.

CORS (`main.ts`): `origin = auth.appOrigins`، `credentials: true`.

پروکسی/IP واقعی (SEC-11، `docs/security-hardening.md`): `app.set("trust proxy", 1)`
و در لبه‌ی اپ `set_real_ip_from 172.16.0.0/12` + `127.0.0.1/32` با
`real_ip_header X-Forwarded-For` و `real_ip_recursive on`؛ لبه‌ی عمومی TLS
(کانتینر `shomalicard-nginx-1`) زنجیره‌ی `X-Forwarded-For` رسیده از CDN را
**دست‌نخورده** پاس می‌دهد (`$http_x_forwarded_for`) و IP نود CDN را تزریق
نمی‌کند. اعتماد فقط به دامنه‌های خصوصی داکر است؛ بنابراین `req.ip` برای
rate limit و جدول `audit_logs` همان IP واقعی کاربر است (پیش‌تر `172.22.0.1`
ثبت می‌شد). دامنه‌های رسمی ArvanCloud پس از تأیید provider به همین اعتماد
اضافه می‌شوند (بخش ریسک‌های پذیرفته‌شده در سند هاردنینگ).

**منع سرو plaintext (SEC-12):** در `location /` نگینکس اپ، هر درخواست بدون
`X-Forwarded-Proto: https` با `301` به `https://shomalicard.ir` هدایت می‌شود؛
ضربه‌ی مستقیم به اوریجین روی `80/8080/8092` دیگر اپ را روی HTTP سرو نمی‌کند.

**پورت اپ فقط داخلی (SEC-13):** پورت منتشرشده‌ی `8092` (که داکر آن را
خارج از UFW باز می‌کرد) با زنجیره‌ی `SHOMALICARD-ORIGIN` در `DOCKER-USER` به
`172.18.0.0/16` + `172.22.0.0/16` + `127.0.0.1` محدود شده و با یونیت
`shomalicard-netrules.service` پایدار است؛ از اینترنت به timeout می‌خورد.

**احراز هویت سرور (SEC-15/16):** `fail2ban 1.1.0` با jail `sshd`
(findtime 10m، maxretry 5، bantime 6h) فعال است و یک drop-in اختصاصی
(`/etc/ssh/sshd_config.d/01-arvan-root-login.conf`) `PermitRootLogin
prohibit-password`، `PasswordAuthentication no`، `PermitEmptyPasswords no` و
`MaxAuthTries 3` را اعمال می‌کند؛ پیش از این ورود ریشه با رمز باز بود و
بروت‌فورس فعال. جزئیات و rollback در `docs/security-hardening.md` (بخش ۶).

**هدرهای همهٔ لوکیشن‌ها (SEC-22):** چون نگینکس `add_header` را از
`location /` به لوکیشن‌های خواهر ارث نمی‌دهد، `X-Content-Type-Options`
(`nosniff`)، `Cross-Origin-Resource-Policy` (`same-origin`) و
`Strict-Transport-Security` در بلوک‌های `/_next/static/`، `/api/` و
`/minio/` نیز صریح ست شده‌اند (یافتهٔ اسکن فعال OWASP ZAP روی دارایی‌های
استاتیک و `/api/`)؛ جزئیات در `docs/security-hardening.md` (SEC-22).

سراسری (`main.ts`): پیشوند `/api`، `ValidationPipe`
(`whitelist`, `transform`, `forbidNonWhitelisted`)، فیلتر خطای یکسان
(`{success:false, statusCode, path, timestamp, error}`) و اینترسپتور پاسخ
(`{success:true, data}`).

---

## ۷) گاردها و نقش‌ها

- `JwtAuthGuard` روی مسیرهای محافظت‌شده؛ توکن از کوکی `sc_access` یا هدر
  `Authorization: Bearer`.
- `JwtStrategy.validate` **async** است و علاوه بر بررسی `typ=access`، کلید
  `user:blocked:{sub}` را در Redis چک می‌کند؛ اگر ست باشد → `401`.
- `RolesGuard` + `@Roles("ADMIN")` برای مسیرهای ادمین.
- `@CurrentUser()` مقدار `{ sub, email, role }` را برمی‌گرداند.
- **ادمین واگذارشدهٔ کسب‌وکار:** علاوه بر نقش‌های بالا، دسترسی به پنل هر
  کسب‌وکار از `BusinessAccessService` می‌گذرد. مالک همهٔ مجوزها را دارد؛
  ادمین واگذارشده فقط با وضعیت `ACTIVE`، تطابق کد ملی،
  `identityVerifiedAt` و اتصال شمارهٔ دعوت‌شده در `User.phone` یا `UserPhone`
  و فقط برای مجوزهای صریح خود دسترسی دارد. فعال‌سازی دستی نیز کاربر را با
  شماره یا کد ملی پیدا می‌کند و بدون احراز هویت و اتصال شماره انجام نمی‌شود.
  جزئیات در `docs/business-admins.md` است.

---

## ۸) بلاک / غیرفعال‌سازی کاربر (ادمین)

- اندپوینت: `PATCH /api/admin/users/:id/status` با
  `{ status: "ACTIVE" | "SUSPENDED" | "PENDING" }` (فقط `ADMIN`).
- تغییر وضعیت حساب‌های `ADMIN` ممنوع است → `403`.
- بلاک (`SUSPENDED`) یعنی:
  1. همهٔ نشست‌های رفرش کاربر باطل می‌شوند (`revokeUserSessions`).
  2. کلید `user:blocked:{id}` در Redis با TTL یک‌ساله ست می‌شود →
     گارد JWT فوراً همهٔ درخواست‌های کاربر را `401` می‌کند.
  3. در ورود بعدی هم `verifyOtp`/`verifyEmailOtp` وضعیت را چک و `401` می‌دهند.
- فعال‌سازی (`ACTIVE`) کلید `user:blocked:{id}` را حذف می‌کند.
- جزئیات کامل کاربر: `GET /api/admin/users/:id` (پروفایل + شمارش‌ها +
  کسب‌وکارها + آگهی‌ها + علاقه‌مندی‌ها + پیام‌ها + گزارش‌ها).

---

## ۹) رمز عبور و seed

- ورود کاربران با OTP است؛ فیلد `passwordHash` صرفاً برای حساب‌های بوت‌استرپ.
- هش رمز: `scrypt` با نمک تصادفی ۱۶ بایتی و قالب `salt:key`
  (`apps/api/prisma/seed.ts`).
- seed ادمین: `admin@shomalicard.ir` (موبایل `09120000000`) و ارتقای
  شمارهٔ `09117818389` به `ADMIN` به‌صورت idempotent.

---

## ۱۰) ثبت کلیدهای Redis

تمام کلیدهای نشست/بلاک در `apps/api/src/common/auth/session.store.ts` (سرویس
`SessionStore`) مدیریت می‌شوند تا auth و admin نام‌گذاری کلید را تکرار نکنند.

| کلید | کاربرد | TTL |
|---|---|---|
| `otp:{role}:{identifier}` | کد OTP (هش + attempts) | ۱۲۰s |
| `otp:req:phone:{phone}` | محدودیت نرخ درخواست موبایل | پنجره |
| `otp:req:email:{email}` | محدودیت نرخ درخواست ایمیل | پنجره |
| `otp:req:ip:{ip}` | محدودیت نرخ درخواست IP | پنجره |
| `otp:verify:ip:{ip}` | محدودیت نرخ تأیید IP | پنجره |
| `refresh:{jti}` | رکورد رفرش‌توکن | عمر رفرش |
| `refresh:user:{id}` | مجموعه jtiهای کاربر | عمر رفرش |
| `user:blocked:{id}` | نشانهٔ بلاک کاربر | ۱ سال |
| `delivery-webhook:{token}` | محدودیت نرخ وبهوک رهیاب به‌ازای هر فروشگاه | ۶۰s |
| `passkey:code:register:{userId}:{sid}:{attemptId}` | کد پیامکی افزودن کلید (هش + attempts) | `PASSKEY_CODE_TTL_SECONDS` |
| `passkey:code:delete:{userId}:{sid}:{attemptId}` | کد پیامکی حذف کلید (هش + attempts + targetId) | `PASSKEY_CODE_TTL_SECONDS` |
| `passkey:grant:reg:{userId}:{sid}:{attemptId}` | مجوز ثبت پس از تأیید کد | `PASSKEY_GRANT_TTL_SECONDS` |
| `passkey:challenge:register:{userId}:{sid}:{attemptId}` | challenge ثبت + `grantId` | `PASSKEY_CHALLENGE_TTL_SECONDS` |
| `passkey:challenge:login:{bindingId}` | challenge ورود (مقید به کوکی `sc_webauthn`) | `PASSKEY_CHALLENGE_TTL_SECONDS` |
| `passkey:handoff:{handoffId}` | رکورد handoff QR (`secretHash`, `status`, `userId`) | `PASSKEY_HANDOFF_TTL_SECONDS` |
| `passkey:req:user:{id}` / `passkey:req:ip:{ip}` | محدودیت نرخ درخواست کد | پنجره |
| `passkey:verify:user:{id}` / `passkey:verify:ip:{ip}` | محدودیت نرخ تأیید/حذف | پنجره |
| `passkey:login:ip:{ip}` | محدودیت نرخ ورود | پنجره |
| `passkey:handoff:start:ip:{ip}` | محدودیت نرخ شروع handoff | پنجره |
| `passkey:handoff:poll:ip:{ip}` | محدودیت نرخ poll وضعیت handoff | پنجره |

---

## ۱۱) نقشه فایل‌ها

**بک‌اند**
- `apps/api/src/main.ts` — bootstrap، prefix، pipes، CORS، trust proxy.
- `apps/api/src/common/security/security.middleware.ts` — هدرها، CSRF، Origin.
- `apps/api/src/common/auth/{auth.constants.ts,cookies.ts}` — نام کوکی‌ها و ابزار.
- `apps/api/src/common/auth/{session.store.ts,session.module.ts}` — کلیدهای نشست/رفرش/بلاک Redis.
- `apps/api/src/common/crypto/{secret-crypto.service.ts,secret-crypto.module.ts}` — رمزنگاری AES-256-GCM سکرت‌های شخص‌ثالث.
- `apps/api/src/common/guards/{jwt-auth.guard.ts,roles.guard.ts}`
- `apps/api/src/common/decorators/{current-user.decorator.ts,roles.decorator.ts}`
- `apps/api/src/common/utils/phone.ts` — نرمال‌سازی شماره.
- `apps/api/src/common/mail/mail.service.ts` — SMTP چابکان.
- `apps/api/src/modules/auth/auth.controller.ts`
- `apps/api/src/modules/auth/auth.service.ts`
- `apps/api/src/modules/auth/auth-cookies.service.ts`
- `apps/api/src/modules/auth/passkey.service.ts` — منطق Passkey/WebAuthn.
- `apps/api/src/modules/auth/passkey.controller.ts` — `/api/auth/passkey/*`.
- `apps/api/src/modules/auth/passkeys.controller.ts` — `/api/users/me/passkeys/*`.
- `apps/api/src/modules/auth/dto/passkey-*.dto.ts` — DTOهای Passkey.
- `apps/api/src/modules/auth/otp-delivery.service.ts`
- `apps/api/src/modules/auth/auth.roles.ts` — فهرست نقش‌های مجاز ورود.
- `apps/api/src/modules/auth/strategies/jwt.strategy.ts`
- `apps/api/src/modules/auth/dto/*` — DTOهای OTP موبایل/ایمیل.
- `apps/api/src/modules/bale/bale.service.ts` — سفیر بله.
- `apps/api/src/modules/store/delivery/{rahyab.client.ts,delivery.service.ts,delivery.controller.ts,delivery-webhook.controller.ts,delivery-sync.service.ts}` — اتصال ارسال رهیاب، امضای HMAC و وبهوک.
- `apps/api/src/modules/admin/{admin.controller.ts,admin.service.ts}`
- `apps/api/src/config/configuration.ts`

**فرانت‌اند**
- `apps/web/src/components/auth/otp-auth.tsx` — سوییچ موبایل/ایمیل، اعتبارسنجی خودکار، Enter.
- `apps/web/src/components/auth/passkey-activation-dialog.tsx` — فعال‌سازی دوحالته (`otp` ورود دستی / `webotp` خواندن خودکار).
- `apps/web/src/components/auth/passkey-prompt-gate.tsx` — پاپ‌آپ پیشنهاد پس از ورود پیامکی.
- `apps/web/src/components/dashboard/passkeys-card.tsx` — مدیریت کلیدها در امنیت.
- `apps/web/src/components/admin/{admin-gate.tsx,user-detail.tsx}`
- `apps/web/src/app/(auth)/login/page.tsx`، `apps/web/src/app/admin/users/**`
- `apps/web/src/lib/{api.ts,use-session.ts,phone.ts}`
- `apps/web/src/components/layout/site-header.tsx`، `apps/web/src/components/ui/avatar.tsx`

**قواعد UI احراز هویت**
- صفحهٔ `/login` هیچ لینک/میان‌بر مستقیمی به پنل ادمین (`/admin`) نمایش
  نمی‌دهد؛ ادمین از همان فرم ورود عادی با نقش `ADMIN` وارد می‌شود و
  `panelPathForRole` او را به `/admin` می‌برد.
- نام نمایشی هدر سایت پیش از تکمیل احراز هویت فقط شمارهٔ موبایل و پس از
  استعلام هویتی (`identityVerifiedAt`) نام و نام خانوادگی است
  (`displayNameForUser` در `apps/web/src/lib/use-session.ts`).
- پروفایل `/users/me` فیلدهای `identityVerifiedAt` و خلاصهٔ کیف پول
  (`wallet.balance`/`wallet.isActive`) را برمی‌گرداند تا هدر بدون درخواست
  اضافه، نام مناسب و آیکون کیف پول را نشان دهد.

---

## ۱۲) اتصال رهیاب (سکرت‌های رمزنگاری‌شده + وبهوک)

هر فروشگاه بستهٔ «مدیریت فروشگاه» می‌تواند کلید API اختصاصی خودش را در
`/store/delivery` وارد کند تا ارسال با رهیاب برای همان فروشگاه فعال شود.

- **رمزنگاری در حالت سکون:** `apiKey`، `signingSecret` و `webhookSecret` با
  `SecretCryptoService` (`apps/api/src/common/crypto/secret-crypto.service.ts`)
  و الگوریتم **AES-256-GCM** رمز می‌شوند و به شکل
  `v1.<iv>.<tag>.<ciphertext>` (base64url) ذخیره می‌شوند. کلید از
  `SECRETS_KEY` (base64 ۳۲ بایت) خوانده می‌شود؛ اگر ست نشده باشد، به‌صورت
  قطعی از `JWT_SECRET` مشتق می‌شود (هشدار داخل لاگ). پروداکشن باید
  `SECRETS_KEY` را ست کند.
- **عدم افشا:** API هرگز سکرت را برنمی‌گرداند؛ فقط `hasApiKey/hasSigningSecret/
  hasWebhookSecret` و یک راهنمای ماسک‌شده (مثل `dk_ab••••xyz`).
- **ایمیل مالک و ورود با ایمیل:** هنگام «اتصال خودکار»، ایمیل حساب کاربری
  (lowercase/trim، اعتبارسنجی‌شده) به رهیاب فرستاده می‌شود تا مالک بتواند بعداً
  با «ایمیل + کد یکبارمصرف» وارد پنل رهیاب شود. ایمیل نامعتبر پیش از فراخوانی
  با `400` رد می‌شود؛ ایمیل خالی اتصال را متوقف نمی‌کند ولی در UI هشدار داده
  می‌شود. تکرار اتصال برای فروشگاه‌های قدیمی فقط ایمیل خالی را backfill می‌کند
  و کلید جدید نمی‌سازد.
- **کلید پارتنر:** اتصال خودکار فروشگاه‌ها (`POST /api/store/delivery/connect`)
  از `RAHYAB_PARTNER_KEY` استفاده می‌کند که یک **سکرت سطح پلتفرم** است و فقط
  سرور-به-سرور فرستاده می‌شود (هدر `X-Partner-Key`/`Authorization`). هرگز در
  پاسخ API، لاگ یا باندل مرورگر ظاهر نمی‌شود. نبودِ آن یعنی «اتصال خودکار
  غیرفعال» و مسیر دستی همچنان کار می‌کند. فراخوانی‌ها با سقف ۱۰ در دقیقه برای
  هر مالک فروشگاه محدود شده‌اند و خطاهای upstream به `400/409/429/502/503`
  با پیام فارسی ترجمه می‌شوند (بدون نشت جزئیات).
- **امضای درخواست خروجی:** هدرهای `X-API-Key`، `X-Timestamp`، `X-Nonce` و
  `X-Signature` (HMAC-SHA256 base64url روی
  `timestamp\nnonce\nMETHOD\noriginalUrl\nsha256(rawBody)`).
- **وبهوک ورودی:** `POST /api/store/delivery/webhook/{token}` عمومی است؛
  اصالت با `X-Webhook-Signature` روی `timestamp + "." + rawBody` و با سکرت
  همان فروشگاه بررسی می‌شود (`timingSafeEqual`، تحمل زمانی ۶۰۰ ثانیه).
  بدنهٔ خام با `rawBody: true` در `main.ts` نگه داشته می‌شود.
- **ضد تکرار:** هر رویداد با `eventKey` یکتا در `store_delivery_events` ثبت
  می‌شود و رویداد تکراری دوباره اعمال نمی‌شود؛ `nonce` درخواست‌های خروجی هم
  توسط خود رهیاب در Redis رد می‌شود. ثبتِ رویداد در برابر تحویل هم‌زمانِ
  همان رویداد مقاوم است: خطای یکتایی `P2002` به‌عنوان «تکراری» پاسخ داده
  می‌شود (قرارداد «همیشه `2xx`، حداکثر یک‌بار اثر»).
- **محدودیت نرخ:** حداکثر ۳۰۰ درخواست در دقیقه برای هر `token` وبهوک
  (`delivery-webhook:{token}`).
- **کنترل ادمین:** `GET /api/admin/store/deliveries` وضعیت اتصال همهٔ فروشگاه‌ها
  را نشان می‌دهد و `PATCH /api/admin/store/deliveries/:storeId` می‌تواند
  دسترسی هر فروشگاه را فعال/غیرفعال کند.
- **نقشهٔ وضعیت:** `PICKED_UP → SHIPPED`، `DELIVERED → DELIVERED`،
  `CANCELED/FAILED → CANCELED` (با برگرداندن موجودی)، بقیه فقط
  `deliveryStatus` را به‌روز می‌کنند. لغو دستی سفارش رهیاب از مسیر
  `PATCH /api/store/orders/:id/status` بلاک است.
- **شمارهٔ تماس:** رهیاب فقط `09\d{9}` می‌پذیرد، پس شمارهٔ مبدأ/مقصد قبل از
  ارسال با `normalizeIranMobile` استانداردسازی می‌شود. شمارهٔ مقصد الزامی است؛
  شمارهٔ مبدأ پس از R6 رهیاب اختیاری شد (اگر نبود ارسال انجام می‌شود، ولی
  مقدار تایپ‌شدهٔ نامعتبر `400` فارسی می‌گیرد) — بدون تماس با رهیاب.
- **نام تماس:** رهیاب نام تماس هر دو طرف را الزامی می‌داند
  (`2..100` کاراکتر). مبدأ از فرم ارسال و در نبود آن `Store.name`، مقصد از
  فرم ارسال و در نبود آن `Order.customerName` برداشته می‌شود؛ کمتر از ۲
  کاراکتر → `400` فارسی و طول به ۱۰۰ محدود می‌شود.
- **روش پرداخت:** پیش‌فرض `CASH` است و کیف پول رهیاب را درگیر نمی‌کند؛
  `BUSINESS_CREDIT` نیازمند شارژ قبلی کیف پول کسب‌وکار است و در UI هشدار
  داده می‌شود.
- **ترجمهٔ خطای رهیاب:** خطای موجودی/اعتبار → `400` با راهنمای شارژ، خارج از
  محدوده → `400`، سقف نرخ → `429`، سایر → `502` با متن فارسی (بدون `500`
  خام). در صورت وجود، کد ماشین‌خوان رهیاب (`code` مثل `INSUFFICIENT_WALLET` یا
  `DROPOFF_PHONE_REQUIRED`) مبنا قرار می‌گیرد و در `RahyabRequestError.code`
  نگه داشته می‌شود. هیچ سفارش/موجودی در شمالی‌کارت نیمه‌ثبت نمی‌شود.
- **تلاش دوبارهٔ مقاوم:** `rahyabRequest` برای درخواست‌های ایمن (GET یا همراه
  `Idempotency-Key`) در خطای گذرای شبکه و وضعیت‌های `502/503/504` یک‌بار
  دوباره تلاش می‌کند و هر تلاش `timestamp`/`nonce`/امضای تازه می‌سازد.
- **همگام‌سازی جایگزین:** اگر وبهوک نرسد، `StoreDeliverySyncService` هر ۵ دقیقه
  سفارش‌های در جریان را از `GET /external/orders/:id` همگام می‌کند.
- **قرارداد بین‌پلتفرمی:** نکات هم‌کاری و اختلاف‌های شناسایی‌شدهٔ API رهیاب در
  `docs/rahyab-interop-contract.md` ثبت شده است.

---

## ۱۳) هویت با کد ملی و عضویت در کسب‌وکار

بسته‌های مدیریت کسب‌وکار (نخستین بسته: «مدیریت شهریه») کاربران نهایی را
به‌عنوان **عضو کسب‌وکار** ثبت می‌کنند. هویت این کاربران بر پایهٔ **کد ملی**
است، نه شمارهٔ تماس؛ شمارهٔ موبایل فقط کانال تماس/OTP است.

- **کلید یکتا:** `User.nationalId` یکتاست (`String? @unique`) و با
  `normalizeNationalId` (تبدیل ارقام فارسی/عربی + اعتبارسنجی رقم کنترلی)
  نرمال می‌شود. الگو/پیام مشترک در `apps/api/src/common/utils/national-id.ts`.
- **ترتیب تشخیص حساب** در `AuthService.resolveAccountByNationalId`: ابتدا
  کد ملی → سپس شمارهٔ موبایل (و اتصال کد ملی به همان حساب) → در نهایت ساخت
  کاربر جدید. تضاد کد ملی/موبایل با پیام فارسی `409` برگردانده می‌شود.
- **جریان عضویت عمومی:** `GET /api/public/businesses/:slug/join` اطلاعات
  کسب‌وکار/بسته را برمی‌گرداند؛ `POST .../join/request` کد OTP می‌فرستد و
  `POST .../join/verify` پس از تأیید، کاربر را می‌سازد/پیدا می‌کند،
  `BusinessMember` را upsert می‌کند و کوکی‌های نشست را ست می‌کند.
- **افزودن دستی توسط کسب‌وکار:** `POST /api/businesses/mine/:id/tuition/members`
  با کد ملی + موبایل + نام؛ همان منطق تشخیص حساب را استفاده می‌کند.
- **نمای کاربر عضو:** `GET /api/me/businesses` و `GET /api/me/businesses/:id`
  فقط کسب‌وکارهایی را برمی‌گردانند که کاربر در آن‌ها عضو فعال است و سوابق
  پرداخت خودِ او را نشان می‌دهند (بدون افشای سایر اعضا).
- **مالکیت:** همهٔ اندپوینت‌های `businesses/mine/:businessId/*` با
  `JwtAuthGuard` و بررسی `ownerId` محافظت می‌شوند؛ فعال‌بودن بستهٔ شهریه نیز
  جداگانه بررسی می‌شود.
- **کارت بانکی:** شمارهٔ کارت خام ذخیره می‌شود ولی در همهٔ پاسخ‌ها فقط با
  ماسک `**** **** **** 1234` برگردانده می‌شود.

---

## ۱۴) چک‌لیست بازبینی امنیتی (هنگام تغییر)

- [ ] کد OTP هرگز خام ذخیره/لاگ نمی‌شود؛ هش با `OTP_PEPPER`.
- [ ] `OTP_DEV_MODE=false` در پروداکشن.
- [ ] کوکی‌ها `HttpOnly` (+ `Secure` در پروداکشن) و `SameSite=Lax`.
- [ ] هیچ توکنی در `localStorage` نیست.
- [ ] CSRF برای همهٔ متدهای تغییردهنده فعال است.
- [ ] `APP_ORIGIN` فقط دامنه‌های واقعی.
- [ ] محدودیت نرخ برای request/verify فعال و منطقی است.
- [ ] `JWT_*` و `OTP_PEPPER` مقادیر تصادفی و محرمانه‌اند.
- [ ] بلاک کاربر هم نشست‌ها را باطل کند و هم ورود/درخواست را ببندد.
- [ ] `SECRETS_KEY` در پروداکشن ست شده و سکرت‌های شخص‌ثالث خام ذخیره نمی‌شوند.
- [ ] هر وبهوک ورودی امضا (HMAC) و تحمل زمانی دارد و رویداد تکراری اعمال نمی‌شود.
- [ ] هویت اعضای کسب‌وکار با کد ملی یکتا (نه موبایل) و با اعتبارسنجی رقم کنترلی است.
- [ ] ثبت‌نام اولیه فقط با موبایل است و ورود با ایمیل برای ایمیل ثبت‌نشده در
      پروفایل حساب جدید نمی‌سازد.
- [ ] کیف پول تا تأیید کد ملی فعال نیست و انتقال کیف به کیف با کد ملی و تأیید
      هویت دریافت‌کننده انجام می‌شود.
- [ ] اندپوینت‌های `businesses/mine/*` مالکیت کسب‌وکار و فعال‌بودن بسته را بررسی می‌کنند.
- [ ] شمارهٔ کارت بانکی در پاسخ‌ها ماسک می‌شود.
- [ ] ثبت Passkey فقط با کد پیامکی تازهٔ مخصوص عملیات و مجوز یک‌بارمصرف است؛
      نشست باز یا OTP ورود عادی کافی نیست. در حالت `webotp` فرم فعال‌سازی فیلد
      ورود دستی کد ندارد؛ در حالت `otp` ورود دستی مجاز و کنترل سمت سرور همان
      کد تازه + مجوز یک‌بارمصرف است.
- [ ] `PASSKEY_ORIGINS`/`PASSKEY_RP_ID` از پیکربندی مورد اعتماد (نه هدر درخواست)
      خوانده می‌شوند و در production فقط HTTPS و RP ID معتبر است.
- [ ] challenge و کد Passkey اتمی/یک‌بارمصرف‌اند؛ `userHandle` غیرشخصی است و
      حساب از credential تأییدشده تعیین می‌شود (نه شناسهٔ کلاینت).
- [ ] SMS جایگزین حفظ شده و ریسک وابستگی امنیت حساب به SMS مستند است.
- [ ] این سند و `docs/auth-changelog.md` به‌روز شده‌اند.

---

## ۱۵) هویت استعلامی و ورود چندشماره‌ای

- **کد ملی، هویت اصلی است.** پس از استعلام هویتی موفق، `User.nationalId` و
  `User.identityVerifiedAt` ست می‌شود و `firstName`/`lastName`/`fullName` دیگر
  از طریق `PATCH /api/users/me` قابل تغییر نیستند (نه کاربر، نه ادمین).
- **ورود چندشماره‌ای:** هر شمارهٔ تاییدشده در جدول `UserPhone` ثبت می‌شود؛
  `resolveAccount` ابتدا `User.phone` و سپس `UserPhone` را می‌گردد، بنابراین
  ورود با هر شمارهٔ تاییدشده به همان حساب می‌رسد.
- **کاربر بدون شماره موبایل (ثبت‌نام با ایمیل):** اگر `User.phone` خالی باشد،
  در فرم «تکمیل احراز هویت» شماره موبایل بدون OTP دریافت می‌شود (با هشدار
  «شماره موبایل باید متعلق به کد ملی باشد») و برای استعلام شاهکار به کار
  می‌رود؛ در صورت موفقیت شاهکار، شماره به‌عنوان `User.phone` و در
  `VerifiedContact`/`UserPhone` ثبت می‌شود.
- **ادغام حساب:** اگر استعلام هویتیِ یک شمارهٔ جدید به کد ملی موجود برسد،
  شمارهٔ جدید به‌عنوان `VerifiedContact`/`UserPhone` به حساب قبلی اضافه
  می‌شود، سفارش و فاکتور به همان حساب منتقل و نشست جدید برای حساب قبلی صادر
  می‌شود؛ ارجاع‌های بدون تعارض (کسب‌وکار، پست، پیام، اعلان، تیکت و …) با
  `reassignUserReferences` به حساب اصلی منتقل و سپس حساب موقت با `purgeUser`
  **به‌طور کامل (فیزیکی) حذف** می‌شود تا ایمیل/موبایل/کد ملی‌اش آزاد شود.
  موجودی کیف پول حساب موقت (در صورت وجود) هم با دو ردیف
  `TRANSFER_OUT`/`TRANSFER_IN` به کیف پول حساب اصلی منتقل می‌شود.
- **کیف پول وابسته به کد ملی:** کیف پول هر کاربر فقط پس از تأیید کد ملی
  (`identityVerifiedAt`) فعال می‌شود؛ پیش از آن واریز/مصرف/انتقال از کیف پول
  مسدود است. انتقال کیف به کیف فقط با کد ملی و پس از نمایش/تأیید هویت
  دریافت‌کننده انجام می‌شود (جزئیات در `docs/wallet.md`).
- **غیرفعال‌سازی در برابر حذف کامل:** ادمین به‌طور معمول کاربر را غیرفعال
  (`SUSPENDED`) می‌کند. «حذف کامل کاربر» در پنل ادمین یک تراکنش واحد است که
  با `purgeUser` تمام رکوردهای وابسته (کیف پول، تراکنش‌ها، استعلام‌ها،
  اعلان‌ها، کسب‌وکارها، پست‌ها، تیکت‌ها و …) را پاک و سپس ردیف `User` را
  فیزیکی حذف می‌کند تا ایمیل/موبایل/کد ملی برای ثبت‌نام مجدد آزاد شود. هیچ
  کاربر soft-delete باقی نمی‌ماند؛ ردیف‌های قدیمیِ `deletedAt != null` هم در
  بوت سرور با `purgeSoftDeletedUsers` پاک‌سازی می‌شوند.
- **تاریخچهٔ ماندگار:** رویدادهای احراز هویت (`auth.register`، `auth.login`،
  `auth.logout`، `auth.email.register`) و حذف کاربر (`admin.user.delete`) در
  جدول `audit_logs` (بدون FK به `users`) ثبت می‌شوند و با حذف کاربر از بین
  نمی‌روند؛ جزئیات در `docs/audit-log.md`.
- **هزینه و حالت اجرا:** `INQUIRY_MODE=live` فراخوانی واقعی (پولی) انجام
  می‌دهد؛ `simulate` نتیجهٔ ساختگی برمی‌گرداند تا جریان بدون هزینه تست شود.
- جزئیات کامل قواعد در `docs/inquiry-user-flow.md` نگهداری می‌شود و هر تغییر
  در قواعد باید همان‌جا و در همین سند به‌روز شود.
