# راهنمای پیاده‌سازی ورود و ثبت‌نام با موبایل و ایمیل (OTP)

این سند برای **ایجنت** (یا هر توسعه‌دهنده‌ای) نوشته شده تا فقط با دریافت فایل
`.env` بتواند جریان «ورود/ثبت‌نام با کد یکبارمصرف» را روی هر سایت دیگری پیاده
کند. سه کانال ارسال پشتیبانی می‌شود:

1. **پیامک** با «کد آماده» ملی‌پیامک.
2. **پیام‌رسان بله** با سرویس «سفیر».
3. **ایمیل** با SMTP ابری چابکان.

> ⚠️ هیچ مقدار محرمانه‌ای در این فایل نیست. همه‌چیز از `.env` خوانده می‌شود.
> توکن‌ها/رمزها را در کد هاردکد یا کامیت نکنید.

> 🧱 این سند فقط «جریان ورود/ثبت‌نام» را پوشش می‌دهد. برای بقیهٔ استک
> (NestJS، Prisma، Next.js، امنیت پایه، استقرار و متغیرهای محیطی) از
> `docs/stack-playbook.md` استفاده کنید.
>
> 🔑 برای افزودن **کلید عبور (Passkey / WebAuthn)** به‌عنوان روش تکمیلی کنار
> همین OTP، راهنمای قابل‌انتقال `docs/passkey-agent-guide.md` و پیاده‌سازی
> as-built `docs/passkey-auth.md` را ببینید.

---

## ۱) متغیرهای محیطی موردنیاز (`.env`)

فقط این کلیدها لازم است؛ مقادیر را کاربر در `.env` می‌گذارد:

```dotenv
# پیامک — ملی‌پیامک (آدرس کامل اندپوینت کد آماده)
MELIPAYAMAK_OTP_URL=
# اختیاری: شناسهٔ رکورد OTP در کنسول (پارامتر with) برای حساب‌های چندرکوردی
MELIPAYAMAK_OTP_WITH=
SMS_TIMEOUT_MS=15000

# بله — سرویس سفیر
BALE_ENABLED=true
BALE_API_ACCESS_KEY=
BALE_BOT_ID=
BALE_SAFIR_URL=https://safir.bale.ai/api/v3/send_message
BALE_TIMEOUT_MS=15000

# ایمیل — SMTP چابکان
MAIL_HOST=
MAIL_PORT=587
MAIL_SECURE=false
MAIL_USER=
MAIL_PASSWORD=
MAIL_FROM=
MAIL_FROM_NAME=

# کد و محدودیت نرخ
OTP_DEV_MODE=false
OTP_REQUEST_PHONE_LIMIT=10
OTP_REQUEST_IP_LIMIT=60
OTP_VERIFY_IP_LIMIT=60
OTP_RATE_WINDOW_SECONDS=600
OTP_PEPPER=
```

نکته: `MAIL_SECURE=false` با پورت `587` یعنی STARTTLS. اگر پورت `465` بود،
`MAIL_SECURE=true` بگذارید.

---

## ۲) معماری جریان

دو مسیر مستقل با منطق مشترک:

- **موبایل:** `POST /auth/otp/request { phone, role, channel }` →
  `POST /auth/otp/verify { phone, code, role }`
- **ایمیل:** `POST /auth/email/otp/request { email, role }` →
  `POST /auth/email/otp/verify { email, code, role }`

قواعد:

- کد **۵ رقمی**، اعتبار **۱۲۰ ثانیه**، حداکثر **۵ تلاش** اشتباه.
- کد هرگز به‌صورت خام ذخیره نمی‌شود؛ فقط `HMAC-SHA256(pepper, role:identifier:code)`.
- ذخیره در Redis با کلید `otp:{role}:{identifier}` (identifier = شماره یا ایمیل).
- با تأیید موفق، کد حذف و نشست (JWT/cookie) صادر می‌شود.
- اگر کاربر وجود نداشت، در همان لحظه ساخته می‌شود (ثبت‌نام = ورود).
- `OTP_DEV_MODE=true` فقط برای تست: کد در پاسخ برگردانده می‌شود. در پروداکشن
  حتماً `false` باشد، وگرنه هر کسی می‌تواند با هر شماره/ایمیلی وارد شود.

### تغییر ایمیل کاربر واردشده

برای ثبت یا تغییر ایمیل در پروفایل، از همان الگوی OTP ایمیل با اسکوپ
مختص کاربر استفاده کنید:

- `POST /users/me/email/otp/request { email }` → ارسال کد ۵ رقمی به ایمیل جدید.
- `POST /users/me/email/otp/verify { email, code }` → ثبت ایمیل و برگرداندن
  پروفایل به‌روز.

قواعد: ایمیل باید یکتا باشد (به‌جز خود کاربر)، کلید Redis با پیشوند
`otp:email-change:{userId}:{email}` ذخیره شود تا با OTP ورود قاطی نشود، و
یکتایی در لحظهٔ تأیید دوباره بررسی گردد.

---

## ۳) قرارداد سرویس‌ها

### ۳-۱) ملی‌پیامک — کد آماده

اندپوینت کامل در `.env` است (`MELIPAYAMAK_OTP_URL`). خود سرویس کد را تولید،
ارسال و در پاسخ برمی‌گرداند:

```http
POST {MELIPAYAMAK_OTP_URL}
Content-Type: application/json

{ "to": "09123456789", "with": 5824 }
```

پارامتر `with` اختیاری است و از `MELIPAYAMAK_OTP_WITH` خوانده می‌شود؛ فقط
برای حساب‌هایی که بیش از یک رکورد OTP دارند لازم است. اگر خالی باشد، بدنه
فقط `{ "to": "09123456789" }` خواهد بود.

پاسخ موفق:

```json
{ "code": "93829", "status": "عملیات موفق" }
```

- `code` را استخراج و هش آن را ذخیره کنید (کد را دوباره تولید نکنید).
- اگر `code` برنگشت و `status` غیرخالی بود (مثلاً پاسخ HTTP 200 با
  `{"status":"شماره گیرنده نامعتبر است"}`)، یا HTTP ناموفق بود، خطای
  «ارسال پیامک ناموفق» بدهید.
- اگر پاسخ نه `code` داشت و نه `status` (یا JSON نبود)، خطای «پاسخ نامعتبر
  از سرویس پیامک دریافت شد» بدهید.
- طول کد خروجی باید ۵ رقم باشد تا با `VerifyOtpDto` و ورودی ۵ رقمی وب
  هماهنگ بماند؛ در کنسول ملی‌پیامک رکورد OTP را روی ۵ رقم تنظیم کنید.
- اگر حساب بیش از یک رکورد OTP دارد، آیدی رکورد موردنظر را در
  `MELIPAYAMAK_OTP_WITH` بگذارید؛ در غیر این صورت خالی بماند.
- در پروداکشن این کلیدها باید در `.env` سرور (مسیر اجرای سرویس) ست و پس از
  آن کانتینر API recreate شود؛ تغییر `.env` بدون recreate اعمال نمی‌شود.

### ۳-۲) بله — سفیر

سفیر **مستقیماً با شماره تلفن** ارسال می‌کند (نیازی به اتصال چت نیست).

```http
POST {BALE_SAFIR_URL}
Content-Type: application/json
api-access-key: {BALE_API_ACCESS_KEY}

{
  "request_id": "<uuid یکتا>",
  "bot_id": 123456789,
  "phone_number": "989123456789",
  "message_data": { "otp_message": { "otp": "12345" } }
}
```

- قالب شماره باید **با `98` شروع شود و بدون کاراکتر اضافه** باشد:
  `09xxxxxxxxx` → `989xxxxxxxxx`.
- پاسخ موفق: `{ "message_id": "..." }`.
- خطای شماره بدون بله: HTTP 400 و
  `{"error_data":[{"code":17,"description":"phone number is not bale user"}]}`
  → در این حالت **فقط پیامک** بفرستید (کد خطا را به کاربر نشان ندهید).
- سایر کدهای خطا: `3` محدودیت نرخ، `4` ورودی نامعتبر، `8` شماره نامعتبر.

### ۳-۳) ایمیل — SMTP چابکان

با هر کتابخانه SMTP (مثلاً `nodemailer`) و همان مقادیر `MAIL_*`:

```js
createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT),
  secure: process.env.MAIL_SECURE === "true", // 587 => false (STARTTLS)
  auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD },
});
```

برای ایمیل، کد را **خودتان تولید** کنید (برخلاف ملی‌پیامک):

```js
const code = String(randomInt(10000, 100000));
await transport.sendMail({
  from: `"${process.env.MAIL_FROM_NAME}" <${process.env.MAIL_FROM}>`,
  to,
  subject: "کد ورود شما",
  text: `کد ورود شما: ${code}\nاین کد ۲ دقیقه اعتبار دارد.`,
});
```

نکته: چابکان صندوق مقصد را اعتبارسنجی می‌کند؛ اگر مقصد وجود نداشته باشد خطای
`550 no such user` می‌دهد. پس کد فقط به ایمیل واقعی می‌رسد.

---

## ۴) پیاده‌سازی بک‌اند (نمونه مرجع)

### ۴-۱) نرمال‌سازی شماره (همه‌ی قالب‌ها)

ورودی‌های زیر باید یکسان شوند و به `09xxxxxxxxx` برسند:
`09120000000`، `+989120000000`، `989120000000`، `00989120000000` و ارقام
فارسی/عربی.

```ts
export function normalizeIranMobile(input: string): string | null {
  let value = input
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .trim()
    .replace(/[\s\-().]/g, "");
  if (value.startsWith("+")) value = value.slice(1);
  if (value.startsWith("0098")) value = value.slice(4);
  else if (value.length === 12 && value.startsWith("98")) value = value.slice(2);
  if (value.length === 10 && value.startsWith("9")) value = `0${value}`;
  return /^09\d{9}$/.test(value) ? value : null;
}
```

### ۴-۲) ذخیره و تأیید کد

```ts
const OTP_TTL = 120;
const OTP_MAX_ATTEMPTS = 5;

const otpKey = (role: string, id: string) => `otp:${role}:${id}`;
const hashOtp = (role: string, id: string, code: string) =>
  createHmac("sha256", process.env.OTP_PEPPER!).update(`${role}:${id}:${code}`).digest("hex");

// ذخیره
await redis.set(otpKey(role, id), JSON.stringify({ hash, attempts: 0 }), "EX", OTP_TTL);

// تأیید: اگر هش نخورد، attempts++ و در ۵ تلاش کلید حذف شود.
// در موفقیت: کلید حذف و کاربر findOrCreate شود.
```

### ۴-۳) منطق انتخاب کانال (موبایل)

1. `channel = "bale"` (پیش‌فرض): کد ۵ رقمی بساز → با سفیر بفرست.
   - اگر ارسال شد: هش را ذخیره کن و `channels: ["bale"]` برگردان.
   - اگر `NotBaleUser` بود: `sent:false, notBaleUser:true` برگردان و **هیچ کدی
     ذخیره نکن** تا کاربر دکمه «ارسال با پیامک» را بزند.
2. `channel = "sms"`: با ملی‌پیامک بفرست؛ `code` برگشتی را ذخیره کن.

> برای ایمیل همیشه کد را خودت بساز و با SMTP بفرست.

### ۴-۴) حلقه follow-up در ورود

پس از پیدا/ساخت کاربر، قبل از صدور نشست:

```ts
if (account.status === "SUSPENDED") throw new UnauthorizedException("حساب مسدود است");
if (role === "ADMIN" && account.role !== "ADMIN") throw new UnauthorizedException("دسترسی ادمین ندارید");
```

---

## ۵) پیاده‌سازی فرانت‌اند

- یک سوییچ «موبایل / ایمیل» بالای فرم.
- در حالت موبایل: دکمه اصلی «دریافت کد از طریق بله» با آیکون رنگی بله + دکمه دوم «ارسال کد با پیامک»؛ هنگام ارسال/تأیید، دکمه حالت اسکلت نشان می‌دهد.
- در حالت ایمیل: دکمه «دریافت کد از طریق ایمیل».
- **اعتبارسنجی خودکار:** به‌محض رسیدن به ۵ رقم، کد را خودکار بفرست.
- **Enter:** فرم واقعی (`<form onSubmit>`) بگذارید تا Enter هم ورود کند.
- اگر `notBaleUser` بود، پیام بده: «این شماره در بله عضو نیست؛ دکمه ارسال با پیامک را بزنید».
- در حالت توسعه (`devCode`) کد را برای تست نشان بده؛ در پروداکشن هرگز.

---

## ۶) نشست و امنیت

- اکسس‌توکن کوتاه‌عمر (مثلاً ۱۵ دقیقه) و رفرش‌توکن چرخشی (Rotation).
- توکن‌ها در کوکی **HttpOnly + Secure + SameSite=Lax**؛ هیچ توکنی در
  `localStorage` نگذارید.
- برای درخواست‌های تغییردهنده، CSRF double-submit (کوکی + هدر).
- محدودیت نرخ: per-phone، per-IP برای request و verify (مقادیر بخش ۱).
- بلاک کاربر: علاوه بر `status=SUSPENDED`، نشست‌های رفرش را باطل و یک کلید
  `user:blocked:{id}` در Redis بگذارید و در گارد JWT چکش کنید تا بلاک فوری اعمال شود.

---

## ۷) چک‌لیست استقرار

- [ ] `OTP_DEV_MODE=false` در پروداکشن.
- [ ] `OTP_PEPPER` تصادفی و محرمانه.
- [ ] `MELIPAYAMAK_OTP_URL` با توکن معتبر و اعتبار کافی.
- [ ] `MELIPAYAMAK_OTP_WITH` فقط در صورت داشتن چند رکورد OTP ست شده باشد.
- [ ] طول کد رکورد OTP در کنسول ملی‌پیامک ۵ رقم باشد.
- [ ] env روی سرور پروداکشن ست و کانتینر API پس از آن recreate شده باشد.
- [ ] `BALE_API_ACCESS_KEY` + `BALE_BOT_ID` معتبر (تست: شماره غیربله باید
      `NotBaleUser` بدهد).
- [ ] `MAIL_*` تستی واقعی (ارسال به یک صندوق موجود).
- [ ] کوکی‌ها روی HTTPS و دامنه درست.
- [ ] IP واقعی کاربر پشت CDN/Proxy درست خوانده شود (برای rate limit).

---

## ۸) خطاهای رایج

| علامت | علت | راه‌حل |
|---|---|---|
| `98120000001` خطای شماره نامعتبر | تبدیل اشتباه `09…` به `98…` | `"98" + phone.slice(1)` |
| پیامک نمی‌رسد ولی پاسخ موفق | endpoint اشتباه | از همان `MELIPAYAMAK_OTP_URL` استفاده کن |
| «سرویس ارسال کد تأیید در دسترس نیست» | `MELIPAYAMAK_OTP_URL` در env زمان اجرا خالی است | مقدار را در `.env` سرور ست و کانتینر API را recreate کن |
| «پاسخ نامعتبر از سرویس پیامک دریافت شد» | پاسخ `code` ندارد؛ شماره/توکن نامعتبر یا طول کد غیر ۵ رقم | پاسخ خام را در لاگ API ببین و رکورد OTP را ۵ رقمی کن |
| «ارسال پیامک ناموفق بود، دوباره تلاش کنید» | `status` خطا برگشته یا HTTP غیر 2xx | `status` را در لاگ API بررسی کن |
| بله ارسال نمی‌شود | شماره با `0` یا `+` رفته | فقط `989xxxxxxxxx` بفرست |
| ایمیل خطای `550 no such user` | صندوق مقصد وجود ندارد | مقصد واقعی تست کن |
| کاربر خودکار وارد می‌شود | `OTP_DEV_MODE=true` | در پروداکشن `false` |

---

## ۹) تست سریع

```bash
# ۱) درخواست کد موبایل (پیش‌فرض بله)
curl -X POST "$BASE/auth/otp/request" -H 'Content-Type: application/json' \
  -d '{"phone":"+989120000000","role":"USER"}'

# ۲) اگر notBaleUser بود، درخواست پیامک
curl -X POST "$BASE/auth/otp/request" -H 'Content-Type: application/json' \
  -d '{"phone":"09120000000","role":"USER","channel":"sms"}'

# ۳) درخواست کد ایمیل
curl -X POST "$BASE/auth/email/otp/request" -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","role":"USER"}'

# ۴) تأیید
curl -X POST "$BASE/auth/otp/verify" -H 'Content-Type: application/json' \
  -d '{"phone":"09120000000","code":"12345","role":"USER"}'
```

در حالت `OTP_DEV_MODE=true` کد در پاسخ (`devCode`) برمی‌گردد و می‌توان کل مسیر را
بدون مصرف اعتبار پیامک/ایمیل تست کرد.

---

## ۱۰) الگوی سکرت‌های شخص‌ثالث و وبهوک امضاشده

اگر همین سایت به سرویس بیرونی دیگری وصل شد (مثل پلتفرم ارسال رهیاب) و هر
کسب‌وکار کلید اختصاصی خودش را وارد کرد، این الگو را تکرار کن:

1. **کلید رمزنگاری:** یک `SECRETS_KEY` (base64 ۳۲ بایت، `openssl rand -base64 32`)
   در `.env` بگذار. سکرت‌ها را با **AES-256-GCM** و الگوی
   `v1.<iv>.<tag>.<cipher>` رمز کن (نمونهٔ مرجع:
   `apps/api/src/common/crypto/secret-crypto.service.ts`). هیچ‌وقت سکرت خام
   ذخیره/لاگ نشود.
2. **پاسخ بدون افشا:** در API فقط `hasX` و مقدار ماسک‌شده برگردان، نه مقدار خام.
3. **امضای درخواست خروجی:** `X-Timestamp` + `X-Nonce` + `X-Signature` (HMAC
   base64url) و هش بدنهٔ خام؛ بدنه را دقیقاً همان رشته‌ای بفرست که هش کرده‌ای.
4. **وبهوک ورودی:** `rawBody: true` در `NestFactory.create`؛ امضا را روی
   `timestamp + "." + rawBody` با سکرت همان کسب‌وکار و `timingSafeEqual`
   بررسی کن؛ تحمل زمانی بگذار؛ رویداد تکراری را با یک `eventKey` یکتا رد کن؛
   محدودیت نرخ روی `token` بگذار؛ و مسیر وبهوک را از CSRF **معاف** کن
   (`CSRF_EXEMPT_PREFIXES`) چون مرورگر مبدأ نیست. اگر ثبتِ رویداد منحصربه‌فرد
   است، خطای یکتایی (`P2002` در Prisma) را هم «تکراری» تلقی کن تا تحویل
   هم‌زمانِ همان رویداد باعث `5xx` نشود (قرارداد «همیشه `2xx`، حداکثر
   یک‌بار اثر»).
5. **جایگزین وبهوک:** یک همگام‌سازی دوره‌ای (polling) هم بگذار تا اگر وبهوک
   نرسید وضعیت‌ها عقب نماند.
6. **تلاش دوبارهٔ ایمن:** برای درخواست‌های خروجیِ ایمن (GET یا همراه
   `Idempotency-Key`) در خطای گذرای شبکه و `502/503/504` یک‌بار دوباره تلاش
   کن؛ در هر تلاش `timestamp`/`nonce`/امضای تازه بساز وگرنه محافظ ضدپخش
   طرف مقابل درخواست را رد می‌کند.
7. **اعتبارسنجی پیش از ارسال:** فیلدهای اجباری قرارداد طرف مقابل (نام/شماره
   تماس، محدودهٔ مجاز، روش پرداخت) را قبل از تماس با سرویس بیرونی اعتبارسنجی
   کن و خطا را به پیام فارسی عملیاتی ترجمه کن، نه `500` خام.

> هر بار این لایه را تغییر دادی، `docs/auth-security.md` و همین راهنما را در
> همان تغییر به‌روز کن (قانون `AGENTS.md`).

---

## ۱۱) افزودن Passkey (کلید عبور) کنار OTP

Passkey روش ورود/ثبت **تکمیلی** است و OTP را جایگزین نمی‌کند. قواعد کلیدی:

- **پیشنهاد پس از ورود پیامکی:** فقط پس از تأیید OTP توسط سرور و برای حسابی که
  Passkey ندارد و پیشنهاد را ندیده/رد نکرده؛ با نمایش پاپ‌آپ پیامکی ارسال
  نکن و WebAuthn را شروع نکن.
- **ثبت با کد پیامکی تازه:** فقط بعد از کلیک «فعال‌سازی کلید عبور»، سرور کد
  پیامکی **تازه و مخصوص همین عملیات** به شمارهٔ تأییدشدهٔ حساب می‌فرستد (نه
  شمارهٔ کلاینت). دو حالت تحویل با `PASSKEY_SMS_MODE`:
  - `otp` (پیش‌فرض): همان سرویس OTP آمادهٔ ملی‌پیامک (`MELIPAYAMAK_OTP_URL`)
    کد را می‌سازد/می‌فرستد و کاربر کد را دستی وارد می‌کند؛ روی Safari آیفون،
    Chrome اندروید و دسکتاپ کار می‌کند.
  - `webotp` (اختیاری): کد با خط آخر WebOTP ارسال و در Chrome اندروید خودکار
    خوانده می‌شود (بدون فیلد ورود دستی)؛ Safari آیفون پیام محدودیت صریح
    نشان می‌دهد.
- **ورود:** `allowCredentials: []` + `userVerification:"required"`. دو مسیر
  بین‌دستگاهی: QR استاندارد مرورگر/OS (hybrid، نیازمند بلوتوث) و **QR
  اختصاصی سایت (handoff، بدون بلوتوث)** برای وقتی hybrid شکست می‌خورد؛ در
  handoff، `handoffId` عمومی + `secret` در کوکی HttpOnly، رکورد یک‌بارمصرف،
  challenge مقید به `handoffId` و تأیید با Passkey محلی گوشی. جزئیات در
  `docs/passkey-auth.md` بخش ۴-۱.
- **کنترل‌ها:** challenge/کد/grant اتمی و یک‌بارمصرف؛ Origin/RP ID از
  پیکربندی مورد اعتماد؛ CSRF/محدودیت نرخ/پیام خطای عمومی؛ `userHandle`
  غیرشخصی؛ حساب از credential تأییدشده.
- **SMS جایگزین بماند:** تا وقتی SMS فعال است، امنیت کل حساب به همان مسیر هم
  وابسته است.

جزئیات کامل و ماتریس تست: `docs/passkey-agent-guide.md` و
`docs/passkey-auth.md`.
