# تاریخچهٔ سیستم (Audit Log) — طراحی، نگهداری و خروجی

این سند بخش «تاریخچهٔ سیستم» را توصیف می‌کند: ثبت ماندگار همهٔ درخواست‌های
سرور و رویدادهای مهم دامنه (ثبت‌نام/ورود، تراکنش‌ها، اعلان‌ها، استعلام‌ها،
اقدامات ادمین و حذف کاربر)، جستجو و خروجی گرفتن در پنل ادمین.

اصل حاکم: **تاریخچه مستقل از حساب کاربر است و با حذف کاربر از بین نمی‌رود.**
جدول `audit_logs` هیچ کلید خارجی (FK) به `users` ندارد؛ شناسه‌ها به‌صورت رشته
ذخیره می‌شوند تا پس از حذف کامل کاربر هم رکورد باقی بماند.

## مدل داده

- `audit_logs` — هر رکورد یک رویداد متنی و کم‌حجم:
  - `createdAt` زمان ثبت (UTC، در UI به وقت تهران نمایش داده می‌شود).
  - `category`: `AUTH | USER | WALLET | PAYMENT | INQUIRY | BUSINESS |
    NOTIFICATION | ADMIN | REQUEST | SYSTEM`.
  - `action` شناسهٔ ماشینی رویداد (مثلاً `auth.login`، `wallet.transfer`،
    `admin.user.delete`، `GET /api/...`).
  - `summary` خلاصهٔ فارسی خوانا (حداکثر ۵۰۰ نویسه).
  - `actorId` / `actorRole` / `actorLabel` کاربر انجام‌دهنده (بدون FK).
  - `targetType` / `targetId` / `targetLabel` هدف اقدام (کاربر، کسب‌وکار، …).
  - `method` / `path` / `statusCode` / `durationMs` / `ip` / `userAgent` برای
    درخواست‌های HTTP.
  - `metadata` دادهٔ ساختاریافتهٔ اختیاری (JSON؛ اگر از ۲۰۰۰ نویسه بزرگ‌تر شود
    به `{ truncated: true, preview }` فشرده می‌شود).
  - ایندکس‌ها: `createdAt`، `(actorId, createdAt)`، `(category, createdAt)`،
    `action`، `(targetType, targetId)`.
- `audit_log_settings` — یک ردیف سراسری (`id = "default"`):
  - `retentionMonths` مدت نگهداری به ماه (پیش‌فرض ۶، بازهٔ مجاز ۱ تا ۱۲۰).
  - `disabledCategories` دسته‌هایی که ادمین ثبت‌شان را خاموش کرده (خالی =
    همه فعال).
  - `disabledActions` اقدامات خاموش‌شده (خالی = همه فعال). کلید گروهی مثل
    `inquiry.identity` فرزندانش (`inquiry.identity.success`) را هم خاموش می‌کند.
  - `updatedBy` شناسهٔ ادمینی که آخرین بار تنظیم را تغییر داده.

## چه چیزی ثبت می‌شود؟

1. **همهٔ درخواست‌های HTTP** (میدل‌ور جهانی `createAuditLogMiddleware` که پیش
   از گاردها ثبت می‌شود و روی رویداد `res.finish` می‌نویسد): متد، مسیر، کد
   وضعیت، مدت اجرا، IP (با احترام به `x-forwarded-for`) و User-Agent. چون پیش
   از گاردها اجرا می‌شود، درخواست‌های ردشده با `401`/`403` و مسیرهای ناموجود
   هم ثبت می‌شوند. مسیر `/api/health*` برای جلوگیری از نویز مستثنی است.
2. **رویدادهای دامنه** (با `AuditLogService.record`):
   - احراز هویت: `auth.register`، `auth.login`، `auth.logout`،
     `auth.email.register`، `auth.session.revoke`، `auth.session.revoke_all`.
   - کاربر: `user.profile.update`.
   - کیف پول: `wallet.topup.request`، `wallet.topup.complete`،
     `wallet.transfer`، `wallet.settings.update`، `wallet.admin.status` و
     ثبت هر ردیف دفتر با `wallet.<type>` (مثل `wallet.topup`،
     `wallet.usage_charge`، `wallet.transfer_out`).
   - استعلام: `inquiry.order.paid`، `inquiry.<type>.<status>`،
     `inquiry.identity.merge`.
   - اعلان: `notification.emit`.
   - مدیریت: `admin.user.status`، `admin.user.delete`، `admin.business.delete`.
   - مدیریت (ادامه): `admin.taxonomy.request` (تأیید/رد درخواست افزودن شهر یا
     دسته‌بندی)، `platform.account.create`، `platform.account.update`،
     `platform.account.delete`، `platform.account.reveal` (مشاهدهٔ گذرواژهٔ
     گاوصندوق) و `platform.account.autologin` (ساخت لینک ورود خودکار).

هر رکورد یک **خط جزییات فارسی** در ستون `summary` دارد که با
`describeHttpRequest` برای درخواست‌ها (مثل «دریافت اعلان‌های کاربر (پاسخ ۲۰۰)»)
و به‌صورت دستی برای رویدادهای دامنه (مثل «ورود موفق کاربر …») نوشته می‌شود.

## کنترل ثبت (چه چیزی ثبت شود؟)

- ادمین در تب «تنظیمات نگهداری» می‌تواند هر **دسته** و هر **اقدام** را
  روشن/خاموش کند. فهرست کامل از `GET /api/admin/audit-log/catalog` گرفته
  می‌شود که برای هر مورد یک برچسب و یک خط توضیح فارسی («چه کاری را ثبت
  می‌کند») دارد.
- منطق فیلتر در `AuditLogService.shouldRecord` است: اگر دسته خاموش باشد کل
  دسته رد می‌شود؛ برای دستهٔ `REQUEST` فقط سطح دسته اعمال می‌شود (چون مسیرها
  پویا هستند)؛ در غیر این‌صورت اگر اقدام (یا گروه اقدام) خاموش باشد، ثبت
  نمی‌شود. تنظیمات تا ۳۰ ثانیه کش می‌شود و هر تغییر بلافاصله کش را تازه
  می‌کند تا هر درخواست یک کوئری دیتابیس اضافه نزند.
- رکوردهای خودِ تنظیمات تاریخچه (`admin.audit-log.settings`) و پاک‌سازی دستی
  (`admin.audit-log.cleanup`) همیشه ثبت می‌شوند (`force`) تا قابل رهگیری
  بمانند.

## حذف و ماندگاری

- **حذف کاربر:** ادمین کاربر را به‌صورت فیزیکی حذف می‌کند و تمام رکوردهای
  وابسته (کیف پول، تراکنش‌ها، استعلام‌ها، اعلان‌ها، کسب‌وکارها، …) پاک
  می‌شوند؛ اما رکورد `admin.user.delete` در `audit_logs` باقی می‌ماند چون FK
  ندارد.
- **پاک‌سازی خودکار:** `AuditLogService.onModuleInit` هنگام بالا آمدن و سپس هر
  ۶ ساعت (تایمر unref) رکوردهای قدیمی‌تر از `retentionMonths` را در دسته‌های
  ۱۰۰۰تایی حذف می‌کند. ادمین می‌تواند همین پاک‌سازی را دستی هم اجرا کند.
- **حجم:** متن‌ها کوتاه‌سازی می‌شوند و `metadata` فشرده ذخیره می‌شود تا جدول
  کم‌حجم بماند. متادیتا نباید شامل رمز، کد OTP یا توکن باشد.

## API ادمین

همهٔ مسیرها محافظت‌شده با `JwtAuthGuard + RolesGuard` و نقش `ADMIN` هستند:

| متد | مسیر | توضیح |
| --- | --- | --- |
| `GET` | `/api/admin/audit-log` | فهرست صفحه‌بندی‌شده با فیلتر |
| `GET` | `/api/admin/audit-log/export` | خروجی CSV (UTF-8 با BOM، تا ۵۰۰۰۰ ردیف) |
| `GET` | `/api/admin/audit-log/settings` | خواندن تنظیمات نگهداری |
| `GET` | `/api/admin/audit-log/catalog` | فهرست دسته‌ها و اقدامات قابل ثبت با توضیح فارسی |
| `PATCH` | `/api/admin/audit-log/settings` | تغییر `retentionMonths`، `disabledCategories`، `disabledActions` |
| `POST` | `/api/admin/audit-log/cleanup` | اجرای فوری پاک‌سازی رکوردهای قدیمی |

پارامترهای فیلتر (هم برای فهرست و هم خروجی):
`search` (جستجو در متن/اقدام/کاربر/هدف/مسیر/IP)، `actorId`، `category`،
`action`، `from`، `to` (تاریخ `YYYY-MM-DD` به وقت تهران یا ISO کامل)، `page`،
`pageSize` (حداکثر ۱۰۰).

خروجی CSV ستون‌های زمان (ISO)، دسته، اقدام، خلاصه، کاربر، شناسه کاربر، نقش،
هدف، شناسه هدف، متد، مسیر، کد وضعیت، مدت و IP را دارد و در برابر تزریق فرمول
اکسل (سلول‌های شروع‌شده با `= + - @`) ایمن‌سازی می‌شود.

## پنل ادمین

صفحهٔ `/admin/audit-log` (لینک «تاریخچه سیستم» در ناوبری پنل ادمین) دو تب دارد:

- **تاریخچه:** فیلتر متن/دسته/شناسه کاربر/بازهٔ تاریخ، جدول با جزئیات بازشو
  (metadata، User-Agent، IP)، برچسب فارسی هر اقدام، صفحه‌بندی و دکمهٔ «خروجی
  CSV».
- **تنظیمات نگهداری:** تعیین `retentionMonths`، فهرست «مواردی که ثبت می‌شوند»
  به‌صورت دسته‌بندی‌شده با تیک هر دسته/اقدام و یک خط توضیح فارسی برای هر مورد،
  و دکمهٔ «پاک‌سازی فوری».

## قوانین به‌روزرسانی

هر تغییر در دسته‌ها، رویدادهای ثبت‌شده، تنظیمات نگهداری یا مسیرهای API باید
**در همین فایل** به‌روزرسانی شود. تغییرات مرتبط با احراز هویت/حذف کاربر در
`docs/auth-security.md` و `docs/inquiry-user-flow.md` هم ثبت می‌شوند.
