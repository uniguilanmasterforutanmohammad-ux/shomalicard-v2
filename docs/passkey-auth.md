# احراز هویت با کلید عبور (Passkey / WebAuthn) — وضعیت پیاده‌سازی‌شده

این سند **وضعیت واقعی و as-built** پیاده‌سازی Passkey در `shomalicard-v2` را
ثبت می‌کند: مدل داده، پیکربندی، جریان‌ها، کنترل‌های امنیتی، کلیدهای Redis،
نقشهٔ فایل‌ها و وضعیت تست. Passkey به‌عنوان یک **روش ورود/ثبت تکمیلی** به
احراز هویت موجود (OTP پیامکی/بله/ایمیل + نشست JWT کوکی) اضافه شده است و
هیچ‌کدام از مسیرهای قبلی بازنویسی نشده‌اند.

> 🔒 **قانون طلایی:** هر تغییر در منطق، پیکربندی، کنترل‌های امنیتی یا
> قرارداد این قابلیت باید در همین فایل و در `docs/auth-changelog.md` ثبت شود.
> راهنمای قابل‌انتقال برای پیاده‌سازی روی سایر پلتفرم‌ها:
> `docs/passkey-agent-guide.md`.

---

## ۰) خلاصه

- **کتابخانه‌ها:** `@simplewebauthn/server@14.2.1` (API) و
  `@simplewebauthn/browser@14.2.0` (وب). اعتبارسنجی WebAuthn یا امضا **دستی**
  پیاده نشده؛ همه از API رسمی کتابخانه استفاده می‌کنند.
- **ثبت کلید (Activation):** فقط پس از کلیک کاربر روی «فعال‌سازی کلید عبور»؛
  سرور کد پیامکی **تازه و مخصوص همین عملیات** را به شمارهٔ تأییدشدهٔ حساب
  می‌فرستد. تحویل کد دو حالت دارد (`PASSKEY_SMS_MODE`):
  - **`otp` (پیش‌فرض):** همان سرویس OTP آمادهٔ ملی‌پیامک
    (`MELIPAYAMAK_OTP_URL`) کد را می‌سازد و می‌فرستد و کاربر کد ۵ رقمی را
    دستی وارد می‌کند. روی Safari آیفون، Chrome اندروید و دسکتاپ کار می‌کند.
  - **`webotp` (اختیاری):** کد محلی با خط آخر WebOTP (`@domain #code`) ارسال
    و در مرورگرهای دارای WebOTP (عملاً Chrome اندروید) خودکار خوانده می‌شود؛
    در فرم فعال‌سازی فیلد ورود دستی وجود ندارد.
- **ورود با Passkey:** از کلیدهای قابل‌کشف (`allowCredentials: []`) با
  `userVerification: "required"` استفاده می‌شود. دو مسیر ورود بین‌دستگاهی
  وجود دارد:
  - **QR استاندارد مرورگر/سیستم‌عامل (hybrid)** — دکمهٔ «ورود با کلید عبور»؛
    به بلوتوث و Play Services نیاز دارد و در برخی دستگاه‌ها/مرورگرها شکست
    می‌خورد (مثلاً «no passkeys available»).
  - **QR اختصاصی سایت (handoff)** — دکمهٔ «ورود با QR از گوشی»؛ بدون بلوتوث و
    بدون hybrid؛ فقط از ورود محلی Passkey روی گوشی استفاده می‌کند. جزئیات در
    بخش ۴-۱.
- **پیشنهاد پس از ورود پیامکی:** پس از تأیید OTP توسط سرور، اگر حساب Passkey
  ندارد و قبلاً پیشنهاد را ندیده/رد نکرده باشد، یک پاپ‌آپ نمایش داده می‌شود.
  وضعیت دیدن/رد در `User.passkeyPromptSeenAt` / `passkeyPromptDismissedAt`
  نگه داشته می‌شود.
- **SMS جایگزین باقی می‌ماند.** تا وقتی ورود با پیامک فعال است، امنیت کل حساب
  به امنیت همان مسیر هم وابسته است (ریسک SIM-swap/OTP).
- **حالت `otp` روی Safari آیفون فعال است** (ورود دستی کد). در حالت `webotp`،
  Safari راه قابل‌اتکایی برای تشخیص «AutoFill در برابر تایپ دستی» نمی‌دهد؛
  بنابراین ثبت خودکار روی Safari فعال نیست و پیام محدودیت صریح نمایش داده
  می‌شود.

---

## ۱) مدل داده (Prisma)

فایل: `apps/api/prisma/schema.prisma`.

### `User` (فیلدهای افزوده‌شده)

| فیلد | نوع | توضیح |
|---|---|---|
| `passkeyUserHandle` | `String? @unique` | شناسهٔ ثابت و **غیرشخصی** (۳۲ بایت تصادفی base64url) که به‌عنوان `userID`/`userHandle` WebAuthn استفاده می‌شود؛ هرگز شماره موبایل یا ایمیل نیست. |
| `passkeyPromptSeenAt` | `DateTime?` | زمان نمایش پاپ‌آپ پیشنهاد برای این حساب. |
| `passkeyPromptDismissedAt` | `DateTime?` | زمان رد کردن پیشنهاد («فعلاً نه»). |
| `passkeys` | `PasskeyCredential[]` | رابطهٔ یک‌به‌چند؛ چند Passkey برای یک حساب پشتیبانی می‌شود. |

### `PasskeyCredential`

| فیلد | نوع | توضیح |
|---|---|---|
| `id` | `String @id @default(cuid())` | شناسهٔ داخلی ردیف. |
| `userId` | `String` | مالک کلید (FK به `User`، `onDelete: Cascade`). |
| `credentialId` | `String @unique` | شناسهٔ یکتای credential (base64url) که مرورگر برمی‌گرداند. |
| `publicKey` | `String` | کلید عمومی به‌صورت base64url (خروجی `Uint8Array` کتابخانه). |
| `counter` | `BigInt @default(0)` | شمارندهٔ امضا؛ مقدار صفر مجاز و پذیرفته است. |
| `transports` | `String[] @default([])` | transports گزارش‌شده (`internal`, `hybrid`, `usb`, …). |
| `deviceType` | `String?` | `singleDevice` یا `multiDevice`. |
| `backedUp` | `Boolean @default(false)` | آیا کلید همگام‌سازی/پشتیبان‌گیری شده است. |
| `name` | `String?` | نام نمایشی («کلید عبور این دستگاه» / «کلید عبور همگام‌شده»). |
| `createdAt` / `lastUsedAt` | `DateTime` / `DateTime?` | زمان ثبت و آخرین ورود موفق. |

**نکته:** کلید خصوصی، دادهٔ بیومتریک یا پاسخ کامل WebAuthn هرگز ذخیره یا لاگ
نمی‌شود؛ فقط کلید عمومی، شناسه، شمارنده، transports و متادیتای دستگاه.

---

## ۲) پیکربندی (متغیرهای محیطی)

منبع حقیقت: `apps/api/src/config/configuration.ts` و نمونه در `.env.example`.
در `docker-compose.prod.yml` پیش‌فرض‌های production هم ست شده‌اند.

| کلید | پیش‌فرض | توضیح |
|---|---|---|
| `PASSKEY_RP_ID` | مشتق از `PASSKEY_ORIGINS` (یا `localhost`) | دامنهٔ ثبت‌شده بدون scheme/مسیر. در production باید دامنهٔ واقعی باشد و همهٔ originها را پوشش دهد. |
| `PASSKEY_RP_NAME` | `شمالی‌کارت` | نام نمایشی RP در پنجرهٔ مرورگر. |
| `PASSKEY_ORIGINS` | `APP_ORIGIN` | فهرست originهای مجاز با کاما. در production همه باید `https` باشند. |
| `PASSKEY_WEBOTP_DOMAIN` | برابر `PASSKEY_RP_ID` | دامنهٔ خط آخر پیامک WebOTP (`@domain #code`). |
| `PASSKEY_SMS_MODE` | `otp` | حالت تحویل کد فعال‌سازی: `otp` (سرویس OTP آماده + ورود دستی کد) یا `webotp` (خط WebOTP + خواندن خودکار). مقدار نامعتبر در بوت خطا می‌دهد. |
| `PASSKEY_OTP_WITH` | خالی | شناسهٔ رکورد OTP ملی‌پیامک (`with`) مخصوص Passkey در حالت `otp`؛ در نبودش از `MELIPAYAMAK_OTP_WITH` استفاده می‌شود. |
| `PASSKEY_SMS_BODY_ID` | خالی | (فقط حالت `webotp`) شناسهٔ قالب خط خدماتی اشتراکی ملی‌پیامک برای افزودن کلید؛ در نبود آن از `SMS_SEND_URL` (متن آزاد) استفاده می‌شود. |
| `PASSKEY_DELETE_SMS_BODY_ID` | برابر `PASSKEY_SMS_BODY_ID` | (فقط حالت `webotp`) شناسهٔ قالب پیامک حذف کلید. |
| `PASSKEY_CHALLENGE_TTL_SECONDS` | `300` | عمر challenge ثبت/ورود. |
| `PASSKEY_CODE_TTL_SECONDS` | `120` | عمر کد پیامکی مخصوص Passkey. |
| `PASSKEY_GRANT_TTL_SECONDS` | `300` | عمر مجوز ثبت (grant) پس از تأیید کد. |
| `PASSKEY_HANDOFF_TTL_SECONDS` | `180` | عمر QR handoff (لپ‌تاپ → گوشی) و رکورد Redis آن. |
| `PASSKEY_REQUEST_LIMIT` | `5` | سقف درخواست کد به‌ازای هر کاربر در پنجره. |
| `PASSKEY_VERIFY_LIMIT` | `10` | سقف تأیید/حذف به‌ازای هر کاربر در پنجره. |
| `PASSKEY_LOGIN_LIMIT` | `20` | سقف ورود به‌ازای هر IP در پنجره. |
| `PASSKEY_HANDOFF_LIMIT` | `30` | سقف شروع handoff به‌ازای هر IP در پنجره. |
| `PASSKEY_HANDOFF_POLL_LIMIT` | `600` | سقف poll وضعیت handoff به‌ازای هر IP در پنجره. |
| `PASSKEY_RATE_WINDOW_SECONDS` | `600` | پنجرهٔ محدودیت نرخ. |

**اعتبارسنجی production (fail-fast):** در `NODE_ENV=production`:
- هر `PASSKEY_ORIGINS` باید `https` باشد.
- `PASSKEY_RP_ID` باید hostname هر origin را پوشش دهد (`hostname === rpId` یا
  `hostname.endsWith("." + rpId)`).
- `PASSKEY_RP_ID` نباید `localhost` یا `127.0.0.1` باشد.

`expectedOrigin` و `expectedRPID` همیشه از همین پیکربندی مورد اعتماد خوانده
می‌شوند، **نه از هدر `Host`/`Origin` درخواست**.

---

## ۳) جریان ثبت کلید (Activation)

### ۳-۱) پیشنهاد پس از ورود پیامکی

1. `POST /api/auth/otp/verify` (یا `/email/otp/verify`) پس از ساخت نشست،
   `passkeyPrompt = await PasskeyService.shouldPrompt(userId)` را برمی‌گرداند.
2. `shouldPrompt` فقط وقتی `true` است که: کاربر فعال/غیرمعلق باشد، هیچ
   `PasskeyCredential` نداشته باشد، `passkeyPromptSeenAt` و
   `passkeyPromptDismissedAt` خالی باشند و شمارهٔ تأییدشده داشته باشد.
3. فرانت‌اند `sessionStorage.passkeyPromptPending = "1"` را ست می‌کند. پس از
   ناوبری به پنل، `PasskeyPromptGate` پاپ‌آپ را نمایش می‌دهد و بلافاصله
   `POST /api/auth/passkey/prompt/seen` را صدا می‌زند تا با رفرش/ورود بعدی
   تکرار نشود.
4. متن پاپ‌آپ: «دفعهٔ بعد بدون پیامک وارد شوید. با کلید عبور می‌توانید با
   چهره، اثر انگشت یا رمز قفل دستگاه وارد شوید.» دکمه‌ها: «فعال‌سازی کلید
   عبور» و «فعلاً نه».
5. «فعلاً نه» → `POST /api/auth/passkey/prompt/dismiss` (ثبت
   `passkeyPromptDismissedAt` + رویداد `auth.passkey.prompt.dismiss`).
6. در این مرحله **هیچ پیامکی ارسال و هیچ WebAuthn شروع نمی‌شود.**

### ۳-۲) فعال‌سازی (دو حالت تحویل کد: `otp` پیش‌فرض / `webotp` اختیاری)

فقط پس از کلیک «فعال‌سازی کلید عبور» (در پاپ‌آپ یا در تنظیمات ← امنیت):

1. کلاینت `browserSupportsWebAuthn()` را بررسی می‌کند؛ در مرورگر ناسازگار پیام
   محدودیت صریح نمایش داده می‌شود و **ثبت انجام نمی‌شود** (دکمه‌های «بعداً» و
   «تلاش دوباره»).
2. کلاینت `GET /api/auth/passkey/config` را می‌خواند تا حالت تحویل کد را بداند
   (`{ mode: "otp" | "webotp" }`). در صورت خطا، حالت پیش‌فرض `otp` است.
3. **حالت `otp` (پیش‌فرض — ورود دستی کد):**
   - کلاینت `POST /api/auth/passkey/register/request` را می‌زند.
   - سرور (با نشست معتبر) شمارهٔ تأییدشدهٔ **حساب** را (نه شمارهٔ ارسالی
     کلاینت) تعیین می‌کند، `attemptId` تصادفی می‌سازد و از
     `OtpDeliveryService.sendSmsOtp(phone, PASSKEY_OTP_WITH || MELIPAYAMAK_OTP_WITH)`
     کد را از سرویس OTP آمادهٔ ملی‌پیامک می‌گیرد. فقط هش HMAC کد در Redis با
     کلید `passkey:code:register:{userId}:{sid}:{attemptId}` (TTL کد) ذخیره
     می‌شود.
   - پاسخ `{ sent, expiresIn, attemptId, mode: "otp" }` است (در
     `OTP_DEV_MODE=true` فقط توسعه `devCode` هم برمی‌گردد).
   - کلاینت فیلد ورود کد ۵ رقمی (`autocomplete="one-time-code"`,
     `inputmode="numeric"`) را نشان می‌دهد. کاربر کد را وارد و «تأیید کد و
     ادامه» را می‌زند (تایپ و جای‌گذاری دستی هر دو مجاز است).
4. **حالت `webotp` (اختیاری — خواندن خودکار کد):**
   - کلاینت ابتدا پشتیبانی `OTPCredential`/WebOTP را بررسی می‌کند؛ در Safari
     آیفون یا مرورگر ناسازگار پیام محدودیت صریح نمایش داده می‌شود و ثبت انجام
     نمی‌شود (دکمه‌های «بعداً» و «تلاش دوباره»).
   - کلاینت هم‌زمان `navigator.credentials.get({ otp: { transport: ["sms"] },
     signal })` را شروع می‌کند و `POST /api/auth/passkey/register/request` را
     می‌زند.
   - سرور کد ۵ رقمی محلی می‌سازد، هش HMAC را در همان کلید Redis ذخیره می‌کند
     و پیامک را با هدف روشن و خط WebOTP می‌فرستد:
     «کد افزودن کلید عبور به حساب شما: … . اگر درخواست نداده‌اید، کد را وارد
     یا برای کسی ارسال نکنید.» + خط آخر `@domain #code`.
   - کاربر اجازهٔ خواندن خودکار کد را در پنجرهٔ مرورگر می‌دهد؛ WebOTP کد را
     برمی‌گرداند (بدون فیلد ورودی دستی).
5. `POST /api/auth/passkey/register/options` با `{ attemptId, code }` (مشترک هر
   دو حالت):
   - کد با اسکریپت Lua اتمی مصرف می‌شود (یک‌بارمصرف، سقف ۵ تلاش).
   - `generateRegistrationOptions` با:
     `residentKey: "required"`, `userVerification: "required"`,
     `attestationType: "none"`, `userID` = `passkeyUserHandle` (ایجاد تصادفی
     در صورت نبود)، `excludeCredentials` = همهٔ کلیدهای همان حساب.
   - `grantId` و challenge در Redis ذخیره می‌شوند:
     `passkey:grant:reg:{userId}:{sid}:{attemptId}` و
     `passkey:challenge:register:{userId}:{sid}:{attemptId}`.
6. کلاینت `startRegistration({ optionsJSON })` را اجرا می‌کند (بعد از تأیید
   کد؛ مرورگر/سیستم‌عامل روش تأیید را انتخاب می‌کند و سایت نمی‌تواند اثر
   انگشت/چهره را اجباری یا تضمین کند).
7. `POST /api/auth/passkey/register/verify` با `{ attemptId, grantId, response }`:
   - challenge و grant به‌صورت اتمی (`GETDEL`) مصرف می‌شوند.
   - `verifyRegistrationResponse` با `expectedChallenge`, `expectedOrigin`,
     `expectedRPID`, `requireUserVerification: true`.
   - فقط پس از `verified` بودن، `PasskeyCredential` ذخیره می‌شود (چند کلید
     مجاز؛ تعارض `P2002` → خطای عمومی).
   - رویداد `auth.passkey.register` + اعلان امنیتی (اعلان درون‌برنامه‌ای و
     در صورت فعال‌بودن SMS/ایمیل).
8. پیام موفقیت **فقط پس از ذخیرهٔ موفق در سرور** نمایش داده می‌شود.

**لغو/خطا:** بستن پنجره، لغو WebAuthn یا خطای ثبت، نشست فعلی و ورود پیامکی را
بدون تغییر باقی می‌گذارد. در حالت `webotp` اگر WebOTP در دسترس نبود/لغو
شد/زمان تمام شد، ثبت انجام نمی‌شود و «تلاش دوباره»/«بعداً» نمایش داده می‌شود.

---

## ۴) جریان ورود با Passkey

1. دو دکمهٔ ورود در صفحهٔ ورود (کنار ورود پیامکی):
   - **«ورود با کلید عبور»** — ورود محلی با Passkey همین دستگاه (یا پنجرهٔ
     استاندارد مرورگر برای دستگاه دیگر / hybrid که به بلوتوث نیاز دارد).
   - **«ورود با QR از گوشی»** — جریان QR اختصاصی سایت (بخش ۴-۱) که به بلوتوث
     و Play Services hybrid نیاز ندارد.
   راهنمای متنی: «کلید عبورتان روی گوشی است؟ روی «ورود با QR از گوشی» بزنید و
   QR را با دوربین گوشی اسکن کنید؛ این روش به بلوتوث نیاز ندارد.» و اگر کاربر
   هنوز کلید ندارد: «برای ساخت اولین کلید عبور، سایت را روی گوشی سازگار باز
   کنید.»
2. `POST /api/auth/passkey/login/options` (عمومی):
   - `generateAuthenticationOptions({ rpID, allowCredentials: [], userVerification: "required" })`.
   - challenge زیر کلید `passkey:challenge:login:{bindingId}` (TTL) ذخیره
     می‌شود.
   - کوکی bind مرورگر `sc_webauthn` (HttpOnly، `SameSite=Lax`،
     `Path=/api/auth/passkey`) ست می‌شود تا challenge به همان مرورگر گره بخورد.
3. کلاینت `startAuthentication({ optionsJSON })` را اجرا می‌کند. برای ورود
   بین‌دستگاهی، کاربر در پنجرهٔ مرورگر «استفاده از دستگاه دیگر» را انتخاب و
   QR را با گوشی دارای Passkey اسکن می‌کند (QR را مرورگر/سیستم‌عامل می‌سازد،
   نه سایت؛ Passkey روی کامپیوتر کپی نمی‌شود).
4. `POST /api/auth/passkey/login/verify` با `{ response }`:
   - challenge با `GETDEL` اتمی مصرف می‌شود؛ `bindingId` از کوکی
     `sc_webauthn` خوانده می‌شود (نبود/ناهماهنگی → خطای عمومی).
   - credential با `credentialId` از DB پیدا می‌شود؛ فعال بودن حساب
     (غیر `SUSPENDED` و بدون `deletedAt`) و تطابق `userHandle` پاسخ با
     `User.passkeyUserHandle` مالک بررسی می‌شود.
   - `verifyAuthenticationResponse` با `expectedChallenge`, `expectedOrigin`,
     `expectedRPID`, `requireUserVerification: true`, `credential` (کلید عمومی،
     شمارنده، transports).
   - شمارنده **طبق خروجی کتابخانه** (`authenticationInfo.newCounter`) به‌روز
     می‌شود؛ شرط دستی «بزرگ‌تر از صفر» وجود ندارد (شمارندهٔ صفر مجاز است).
   - حساب از credential تأییدشده تعیین می‌شود، نه از شناسهٔ اعلامی کلاینت.
   - نشست تازه از مسیر استاندارد `AuthService.issueSessionForUser` صادر و
     کوکی‌های احراز هویت ست و کوکی `sc_webauthn` پاک می‌شود.
   - رویداد `auth.passkey.login` ثبت می‌شود.
5. خطای ورود همیشه پیام عمومی «ورود با کلید عبور ناموفق بود» است تا وجود
   حساب/کلید افشا نشود.

### ۴-۱) ورود با QR اختصاصی سایت (Handoff بدون بلوتوث)

جریان استاندارد hybrid مرورگر (QR + بلوتوث + Play Services) در برخی
دستگاه‌ها/مرورگرها شکست می‌خورد (مثلاً خطای «no passkeys available» وقتی گوشی
کلید را دارد). برای همین یک جریان **QR اختصاصی سایت** اضافه شده که فقط از
ورود محلی Passkey روی گوشی (که همیشه کار می‌کند) استفاده می‌کند و **به بلوتوث
نیاز ندارد**. این جریان **استاندارد WebAuthn بین‌دستگاهی نیست** و QR را خود
سایت می‌سازد.

#### مراحل استفاده (کاربر)

1. در **لپ‌تاپ/کامپیوتر**، در صفحهٔ ورود روی **«ورود با QR از گوشی»** بزنید.
   یک QR با شمارش معکوس (پیش‌فرض ۱۸۰ ثانیه) نمایش داده می‌شود.
2. با **دوربین عادی گوشی** (نه Google Lens) QR را اسکن کنید. صفحهٔ
   `/login/handoff/{handoffId}` در مرورگر گوشی باز می‌شود.
3. در گوشی روی **«تأیید با کلید عبور»** بزنید و با اثر انگشت/چهره/رمز قفل
   دستگاه، Passkey همان حساب را تأیید کنید.
4. پس از پیام «ورود تأیید شد»، به لپ‌تاپ برگردید؛ لپ‌تاپ به‌طور خودکار وارد
   حساب می‌شود. (گوشی وارد حساب نمی‌شود.)

**نکات مهم:**
- گوشی باید از قبل Passkey همین حساب را داشته باشد (این جریان جایگزین ساخت
  اولین Passkey نیست).
- اگر QR منقضی شد، دکمهٔ «تلاش دوباره» را بزنید.
- اگر گوشی صفحهٔ «no passkeys available» می‌دهد، یعنی Passkey روی آن گوشی/حساب
  Google در دسترس نیست؛ ابتدا Passkey را روی گوشی بسازید یا همان حساب Google
  را بررسی کنید.
- این جریان به بلوتوث نیاز ندارد و Passkey را روی لپ‌تاپ کپی نمی‌کند.

#### جزئیات فنی جریان

1. **لپ‌تاپ:** کاربر «ورود با QR از گوشی» را می‌زند →
   `POST /api/auth/passkey/handoff/start` (عمومی، CSRF):
   - `handoffId` عمومی (۲۴ بایت تصادفی base64url) و `secret` خصوصی (۳۲ بایت)
     ساخته می‌شود.
   - رکورد Redis `passkey:handoff:{handoffId}` = `{ secretHash, status: "pending", createdAt }`
     با TTL `PASSKEY_HANDOFF_TTL_SECONDS` (پیش‌فرض ۱۸۰ ثانیه) ذخیره می‌شود.
   - `secret` فقط در کوکی HttpOnly `sc_handoff` (مسیر `/api/auth/passkey`،
     `SameSite=Lax`) قرار می‌گیرد؛ در پاسخ API برگردانده نمی‌شود.
   - پاسخ: `{ handoffId, expiresIn }`. فرانت‌اند QR را از
     `${origin}/login/handoff/{handoffId}` می‌سازد و هر ۲ ثانیه وضعیت را
     poll می‌کند.
2. **گوشی:** کاربر QR را با **دوربین عادی گوشی** اسکن می‌کند و صفحهٔ
   `/login/handoff/{handoffId}` باز می‌شود (نیازی به Google Lens نیست).
   - دکمهٔ «تأیید با کلید عبور» →
     `POST /api/auth/passkey/handoff/{handoffId}/options` (عمومی، CSRF):
     وجود و `pending` بودن handoff بررسی، `generateAuthenticationOptions`
     (`allowCredentials: []`, `userVerification: "required"`, `rpID` مورد
     اعتماد) ساخته و challenge زیر `passkey:challenge:login:{bindingId}` با
     `handoffId` ذخیره و کوکی `sc_webauthn` ست می‌شود.
   - کلاینت `startAuthentication` (ورود محلی همین گوشی) را اجرا می‌کند.
   - `POST /api/auth/passkey/handoff/{handoffId}/verify` (عمومی، CSRF، کوکی
     `sc_webauthn`): همان اعتبارسنجی `verifyAuthenticationResponse` با
     `expectedOrigin`/`expectedRPID`/`requireUserVerification: true`؛ challenge
     باید به **همان handoff** گره خورده باشد. پس از تأیید، اسکریپت Lua اتمی
     رکورد را `approved` + `userId` می‌کند (فقط اگر هنوز `pending` باشد).
     حساب از credential تأییدشده تعیین می‌شود، نه از ورودی کلاینت.
     رویداد `auth.passkey.handoff.approve`.
   - این گوشی **وارد حساب نمی‌شود**؛ فقط ورود دستگاه دیگر تأیید می‌شود.
3. **لپ‌تاپ (poll):** `GET /api/auth/passkey/handoff/{handoffId}/status`
   (عمومی، کوکی `sc_handoff`):
   - اسکریپت Lua اتمی: نبود رکورد → `expired`؛ عدم تطابق `secretHash` →
     `forbidden` (خطای عمومی)؛ `pending` → `{ status: "pending" }`؛
     `approved` → رکورد **یک‌بارمصرف** حذف و `userId` برگردانده می‌شود.
   - در صورت `approved`، کنترلر از مسیر استاندارد
     `AuthService.issueSessionForUser` نشست صادر، کوکی‌های احراز هویت را ست و
     کوکی `sc_handoff` را پاک می‌کند و `{ status: "approved", user }` را
     برمی‌گرداند. فرانت‌اند کاربر را ذخیره و ریدایرکت می‌کند.
4. **چرا امن است:**
   - `handoffId` در QR عمومی است اما **به‌تنهایی** اجازهٔ گرفتن نشست نمی‌دهد؛
     فقط مرورگری که `sc_handoff` (secret) را دارد می‌تواند claim کند (یعنی
     همان لپ‌تاپی که handoff را شروع کرده). گوشی یا شخصی که QR را ببیند
     نمی‌تواند نشست لپ‌تاپ را بدزدد.
   - رکورد یک‌بارمصرف و کوتاه‌عمر است؛ دو poll هم‌زمان نمی‌توانند یک نشست
     بگیرند (Lua اتمی).
   - تأیید گوشی فقط با Passkey معتبر و `userVerification: required` ممکن است؛
     نشست باز گوشی به‌تنهایی برای تأیید کافی نیست.
   - challenge به `bindingId` (کوکی مرورگر گوشی) و `handoffId` گره خورده و
     اتمی مصرف می‌شود؛ یک challenge برای handoff دیگر یا ورود عادی پذیرفته
     نمی‌شود.
   - محدودیت نرخ: `passkey:handoff:start:ip:{ip}` (پیش‌فرض ۳۰/پنجره) و
     `passkey:handoff:poll:ip:{ip}` (پیش‌فرض ۶۰۰/پنجره) و `passkey:login:ip:{ip}`
     برای options/verify گوشی.
   - CSRF: `handoff/start`، `.../options` و `.../verify` همگی POST و تحت
     میان‌افزار CSRF هستند؛ `.../status` فقط GET است و کوکی `SameSite=Lax` آن
     را در برابر fetch بین‌سایتی محافظت می‌کند.

---

## ۵) مدیریت و حذف کلید

تنظیمات حساب ← امنیت (`/dashboard/profile#security`، آیتم ناوبری «امنیت»):

- `GET /api/users/me/passkeys` — فهرست کلیدهای کاربر (نام، نوع دستگاه،
  همگام‌سازی، transports، زمان ثبت و آخرین استفاده).
- افزودن کلید: همان دیالوگ فعال‌سازی (بسته به `PASSKEY_SMS_MODE`: ورود دستی
  کد در حالت `otp`، یا خواندن خودکار WebOTP در حالت `webotp`).
- حذف کلید: `POST /api/users/me/passkeys/:id/delete/request` کد پیامکی تازهٔ
  مخصوص حذف می‌فرستد؛ `DELETE /api/users/me/passkeys/:id` با `{ attemptId, code }`
  کد را اتمی مصرف و کلید را حذف می‌کند (`deleteMany` با شرط مالکیت).
  رویداد `auth.passkey.delete` + اعلان امنیتی.
- افزودن و حذف هر دو به کد پیامکی تازه (احراز هویت تازه) نیاز دارند و
  از طریق کانال تأییدشدهٔ موجود (اعلان/SMS/ایمیل) به کاربر اطلاع داده می‌شود.
- کارت تنظیمات صریحاً هشدار می‌دهد: «ورود با پیامک همچنان فعال است. تا زمانی
  که پیامک به‌عنوان روش جایگزین باقی است، امنیت کل حساب به امنیت همان مسیر هم
  وابسته است.»

---

## ۶) کنترل‌های امنیتی مشترک

| کنترل | پیاده‌سازی |
|---|---|
| Challenge | تولید و نگهداری سمت سرور در Redis، کوتاه‌عمر، یک‌بارمصرف با `GETDEL`/Lua اتمی؛ در ثبت به `userId + sid + attemptId`، در ورود به کوکی `sc_webauthn` گره خورده. |
| Handoff QR | `handoffId` عمومی + `secret` خصوصی در کوکی HttpOnly `sc_handoff`؛ رکورد Redis کوتاه‌عمر و یک‌بارمصرف با Lua اتمی برای approve و claim؛ challenge مقید به `bindingId` + `handoffId`. |
| کد پیامکی ثبت/حذف | تازه، هدف‌دار، کوتاه‌عمر، یک‌بارمصرف، محدود به حساب + نشست + تلاش، هش HMAC با `OTP_PEPPER`، سقف ۵ تلاش، مصرف اتمی Lua. |
| Origin / RP ID | از پیکربندی مورد اعتماد (`PASSKEY_ORIGINS` / `PASSKEY_RP_ID`)؛ هرگز از هدر درخواست. در production فقط HTTPS و RP ID معتبر. |
| CSRF | میان‌افزار سراسری `security.middleware.ts` همهٔ متدهای غیر امن (از جمله مسیرهای Passkey) را با توکن `x-csrf-token` + بررسی `Origin` محافظت می‌کند. |
| محدودیت نرخ | Redis `incr`/`expire` برای request/verify/login و handoff start/poll (به‌ازای کاربر و IP). |
| پیام خطا | ورود: «ورود با کلید عبور ناموفق بود»؛ ثبت: «ثبت کلید عبور ناموفق بود»؛ بدون افشای وجود حساب/کلید. |
| اندازهٔ پاسخ | سقف ۶۴KB برای پاسخ WebAuthn پیش از پردازش. |
| نشست | صدور از مسیر استاندارد پروژه؛ `JwtStrategy` ابطال نشست را زنده بررسی می‌کند. |
| لاگ/حریم خصوصی | کلید خصوصی/بیومتریک/پاسخ کامل WebAuthn ذخیره یا لاگ نمی‌شود؛ فقط نام خطا لاگ می‌شود. |
| Audit | `auth.passkey.register`, `auth.passkey.login`, `auth.passkey.handoff.approve`, `auth.passkey.delete`, `auth.passkey.prompt.dismiss` در `audit-log.catalog.ts`. |

---

## ۷) کلیدهای Redis

| کلید | کاربرد | TTL |
|---|---|---|
| `passkey:code:register:{userId}:{sid}:{attemptId}` | کد پیامکی افزودن کلید (هش + attempts) | `PASSKEY_CODE_TTL_SECONDS` |
| `passkey:code:delete:{userId}:{sid}:{attemptId}` | کد پیامکی حذف کلید (هش + attempts + targetId) | `PASSKEY_CODE_TTL_SECONDS` |
| `passkey:grant:reg:{userId}:{sid}:{attemptId}` | مجوز ثبت پس از تأیید کد | `PASSKEY_GRANT_TTL_SECONDS` |
| `passkey:challenge:register:{userId}:{sid}:{attemptId}` | challenge ثبت + `grantId` | `PASSKEY_CHALLENGE_TTL_SECONDS` |
| `passkey:challenge:login:{bindingId}` | challenge ورود (مقید به کوکی `sc_webauthn`) | `PASSKEY_CHALLENGE_TTL_SECONDS` |
| `passkey:handoff:{handoffId}` | رکورد handoff QR (`secretHash`, `status`, `userId`) | `PASSKEY_HANDOFF_TTL_SECONDS` |
| `passkey:req:user:{userId}` / `passkey:req:ip:{ip}` | محدودیت نرخ درخواست | پنجره |
| `passkey:verify:user:{userId}` / `passkey:verify:ip:{ip}` | محدودیت نرخ تأیید/حذف | پنجره |
| `passkey:login:ip:{ip}` | محدودیت نرخ ورود | پنجره |
| `passkey:handoff:start:ip:{ip}` | محدودیت نرخ شروع handoff | پنجره |
| `passkey:handoff:poll:ip:{ip}` | محدودیت نرخ poll وضعیت handoff | پنجره |

---

## ۸) اندپوینت‌ها

| متد | مسیر | احراز هویت | کار |
|---|---|---|---|
| `POST` | `/api/auth/passkey/register/request` | JWT (نشست) | ارسال کد پیامکی مخصوص افزودن کلید |
| `POST` | `/api/auth/passkey/register/options` | JWT (نشست) | مصرف کد + ساخت گزینه‌های ثبت + grant/challenge |
| `POST` | `/api/auth/passkey/register/verify` | JWT (نشست) | اعتبارسنجی پاسخ ثبت + ذخیرهٔ کلید |
| `GET` | `/api/auth/passkey/config` | عمومی | حالت تحویل کد فعال‌سازی (`{ mode: "otp" \| "webotp" }`) |
| `POST` | `/api/auth/passkey/login/options` | عمومی | ساخت گزینه‌های ورود + کوکی bind |
| `POST` | `/api/auth/passkey/login/verify` | عمومی (کوکی bind) | اعتبارسنجی ورود + صدور نشست |
| `POST` | `/api/auth/passkey/handoff/start` | عمومی (CSRF) | شروع QR handoff + کوکی `sc_handoff` |
| `GET` | `/api/auth/passkey/handoff/:handoffId/status` | عمومی (کوکی `sc_handoff`) | poll وضعیت؛ در تأیید، صدور نشست لپ‌تاپ |
| `POST` | `/api/auth/passkey/handoff/:handoffId/options` | عمومی (CSRF) | ساخت گزینه‌های ورود گوشی + کوکی bind |
| `POST` | `/api/auth/passkey/handoff/:handoffId/verify` | عمومی (CSRF + کوکی bind) | تأیید Passkey گوشی + علامت‌گذاری handoff |
| `GET` | `/api/auth/passkey/prompt` | JWT | آیا پاپ‌آپ پیشنهاد نمایش داده شود |
| `POST` | `/api/auth/passkey/prompt/seen` | JWT | ثبت دیده‌شدن پیشنهاد |
| `POST` | `/api/auth/passkey/prompt/dismiss` | JWT | ثبت رد پیشنهاد |
| `GET` | `/api/users/me/passkeys` | JWT | فهرست کلیدها |
| `POST` | `/api/users/me/passkeys/:id/delete/request` | JWT | ارسال کد پیامکی حذف |
| `DELETE` | `/api/users/me/passkeys/:id` | JWT | حذف کلید با کد تازه |

---

## ۹) نقشهٔ فایل‌ها

**بک‌اند**
- `apps/api/src/modules/auth/passkey.service.ts` — منطق کامل Passkey.
- `apps/api/src/modules/auth/passkey.controller.ts` — اندپوینت‌های `/auth/passkey/*`.
- `apps/api/src/modules/auth/passkeys.controller.ts` — اندپوینت‌های `/users/me/passkeys/*`.
- `apps/api/src/modules/auth/dto/passkey-*.dto.ts` — DTOها.
- `apps/api/src/modules/auth/passkey.service.spec.ts` — تست‌های واحد.
- `apps/api/src/modules/auth/auth.controller.ts` — افزودن `passkeyPrompt` به پاسخ verify.
- `apps/api/src/modules/auth/auth-cookies.service.ts` — کوکی `sc_webauthn`.
- `apps/api/src/common/auth/auth.constants.ts` — `WEBAUTHN_COOKIE` و مسیر.
- `apps/api/src/common/redis/redis.service.ts` — `getDel` و `eval` اتمی.
- `apps/api/src/config/configuration.ts` — `PasskeyConfig` + اعتبارسنجی production.
- `apps/api/src/modules/audit-log/audit-log.catalog.ts` — رویدادهای Passkey.
- `apps/api/prisma/schema.prisma` — `PasskeyCredential` و فیلدهای `User`.

**فرانت‌اند**
- `apps/web/src/components/auth/passkey-activation-dialog.tsx` — دیالوگ فعال‌سازی دوحالته (`otp` ورود دستی / `webotp` خواندن خودکار).
- `apps/web/src/components/auth/passkey-qr-login.tsx` — دیالوگ QR اختصاصی سایت (شروع handoff، نمایش QR، poll و ورود).
- `apps/web/src/components/auth/passkey-prompt-gate.tsx` — پاپ‌آپ پس از ورود پیامکی.
- `apps/web/src/components/auth/otp-auth.tsx` — دکمه‌های «ورود با کلید عبور» و «ورود با QR از گوشی» + راهنمای QR.
- `apps/web/src/app/(auth)/login/handoff/[handoffId]/page.tsx` — صفحهٔ گوشی برای تأیید ورود با Passkey.
- `apps/web/src/components/dashboard/passkeys-card.tsx` — مدیریت کلیدها در امنیت.
- `apps/web/src/app/dashboard/profile/page.tsx` — بخش `#security`.
- `apps/web/src/components/layout/panel-layout.tsx` — مانت `PasskeyPromptGate`.
- `apps/web/src/components/layout/panel-nav.tsx` — آیتم «امنیت».
- `apps/web/src/lib/api.ts` — تایپ `PasskeyData`.

---

## ۱۰) تست و وضعیت تحویل

### تست‌های خودکار (سبز)

`apps/api/src/modules/auth/passkey.service.spec.ts` (۳۶ تست) و
`apps/api/src/config/configuration.spec.ts` پوشش می‌دهند:

- پیشنهاد فقط برای حساب بدون Passkey و ندیده/ردنشده؛ ثبت رد + audit.
- حالت `webotp`: ارسال کد هدف‌دار با خط WebOTP و گره‌خوردن به نشست؛ حالت dev.
- حالت `otp`: استفاده از سرویس OTP آماده (`sendSmsOtp`) با `PASSKEY_OTP_WITH`،
  ذخیرهٔ هش کد و تأیید آن، و گزارش `mode: "otp"` بدون ارسال SMS اشتراکی.
- رد کد متعلق به نشست دیگر.
- تولید گزینه‌های `residentKey: required` + `userVerification: required` +
  `attestationType: none` + `excludeCredentials` + ذخیرهٔ grant/challenge.
- رد challenge تکراری/منقضی و grant ناهماهنگ.
- اعتبارسنجی با origin/RP مورد اعتماد و `requireUserVerification: true` +
  ذخیرهٔ کلید.
- رد پاسخ تأییدنشده (نبود UV / origin اشتباه) و credential تکراری.
- ورود با `allowCredentials: []` + `userVerification: required`؛ پذیرش
  شمارندهٔ صفر و به‌روزرسانی از خروجی کتابخانه.
- رد credential حذف‌شده، userHandle ناهماهنگ، challenge تکراری/بدون binding،
  و assertion تأییدنشده.
- حذف با کد تازهٔ گره‌خورده به Passkey و رد کد متعلق به کلید دیگر.
- handoff QR: شروع با `handoffId` عمومی + `secret` هش‌شده و TTL کوتاه؛
  گزینه‌های گوشی مقید به `handoffId`؛ تأیید فقط با assertion معتبر و
  `userVerification`؛ رد challenge متعلق به handoff دیگر یا ورود عادی؛
  رد تأیید پس از انقضا/مصرف؛ poll با `pending`/`approved`/`expired`؛ رد
  secret اشتباه یا نبود کوکی؛ claim یک‌بارمصرف.
- اعتبارسنجی پیکربندی production (HTTPS، پوشش RP ID، رد localhost).

اجرا: `npm test` → ۱۷۹ تست سبز؛ `npm run lint` و `npm run build` سبز.

### تست دستگاه واقعی

| سناریو | وضعیت |
|---|---|
| **QR اختصاصی سایت (handoff)** — لپ‌تاپ Chrome + گوشی Chrome اندروید دارای Passkey | ✅ **تأییدشده توسط کاربر** (روی دستگاه واقعی کار کرد؛ بدون بلوتوث). |
| ورود محلی Passkey روی Chrome اندروید | ✅ **تأییدشده توسط کاربر** (روی موبایل کار کرد). |
| **QR استاندارد مرورگر (hybrid)** — لپ‌تاپ + گوشی | ❌ روی دستگاه کاربر با خطای «no passkeys available» شکست خورد؛ به همین دلیل جریان handoff اضافه شد. |
| **Safari آیفون واقعی** | ⏳ انجام نشده (دستگاه در دسترس نبود). |

**نکته:** تست‌های بالا توسط کاربر روی دستگاه‌های خودش گزارش شده‌اند؛ تست
خودکار (Jest) و build/lint در CI محلی سبز است. Safari آیفون و سایر
ترکیب‌های دستگاه هنوز باید پیش از اعلام عمومی بررسی شوند.

---

## ۱۱) استقرار و Migration

- مخزن **پوشهٔ migration ندارد**؛ اسکیمای Prisma در شروع کانتینر API با
  `npx prisma db push` اعمال می‌شود (`apps/api/Dockerfile`). تغییرات
  `PasskeyCredential` و فیلدهای `User` با همان `db push` اعمال می‌شوند.
- متغیرهای `PASSKEY_*` باید در `.env` پروداکشن ست شوند (پیش‌فرض‌های
  `docker-compose.prod.yml` برای `shomalicard.ir` آماده است).
- **حالت `otp` (پیش‌فرض):** به `MELIPAYAMAK_OTP_URL` (همان سرویس ورود) نیاز
  دارد؛ در نبودش درخواست کد با `503` («سرویس ارسال پیامک در دسترس نیست») رد
  می‌شود. `PASSKEY_OTP_WITH` اختیاری است.
- **حالت `webotp`:** یا `SMS_SEND_URL` (متن آزاد) باید فعال باشد یا
  `MELIPAYAMAK_SHARED_URL` + `PASSKEY_SMS_BODY_ID` ست شود؛ وگرنه `503`.
  ⚠️ ملی‌پیامک فعلاً قالب حاوی خط `@domain #code` را تأیید نمی‌کند؛ تا زمان
  تأیید، حالت پیش‌فرض `otp` است. برای بازگشت به WebOTP کافی است
  `PASSKEY_SMS_MODE=webotp` ست و قالب تأییدشده فعال شود.
- HTTPS در محیط واقعی الزامی است (WebAuthn و WebOTP فقط در secure context).

---

## ۱۲) محدودیت‌ها و ریسک‌های شناخته‌شده

- **وابستگی به SMS:** تا وقتی ورود پیامکی جایگزین است، امنیت کل حساب به امنیت
  همان مسیر (SIM-swap/OTP) وابسته است. حذف SMS یک تصمیم محصولی جداگانه است.
- **QR handoff غیراستاندارد:** جریان QR اختصاصی سایت (بخش ۴-۱) استاندارد
  WebAuthn بین‌دستگاهی نیست و QR را خود سایت می‌سازد. امنیت آن به
  `handoffId` عمومی + `secret` در کوکی HttpOnly + یک‌بارمصرف بودن رکورد +
  تأیید Passkey گوشی وابسته است. گوشی باید از قبل Passkey حساب را داشته باشد؛
  این جریان جایگزین ساخت اولین Passkey نیست.
- **Safari آیفون:** در حالت `otp` ثبت با ورود دستی کد فعال است. در حالت
  `webotp`، ثبت خودکار پشتیبانی نمی‌شود و پیام محدودیت صریح نمایش داده
  می‌شود.
- **تشخیص AutoFill در برابر تایپ دستی:** وب API قابل‌اتکایی برای تشخیص نمی‌دهد؛
  در حالت `otp` هر دو مجازند و کنترل سمت سرور همان کد تازهٔ مخصوص عملیات +
  مجوز یک‌بارمصرف است.
- **WebOTP ثابت نمی‌کند** Passkey روی گوشی صاحب سیم‌کارت ذخیره شده است؛ کنترل
  سمت سرور همان کد تازهٔ مخصوص عملیات + مجوز یک‌بارمصرف است.
- **QR ورود ≠ QR ثبت:** QR استاندارد ورود فقط با کلیدی کار می‌کند که از قبل
  روی گوشی در دسترس است؛ جایگزین تأیید پیامکیِ ثبت نیست.
