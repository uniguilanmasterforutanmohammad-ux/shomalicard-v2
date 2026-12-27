# سیستم اعلان‌ها، پیامک و ایمیل اطلاع‌رسانی

این سند مرجع **قابل استفاده در سایر پروژه‌ها** برای اعلان درون‌سایتی، پیامک و
ایمیل است. هر تغییر در رفتار، مدل داده، API، تعرفه یا قواعد کسر هزینه باید در
همین سند به‌روزرسانی شود.

## ۱) مفاهیم

- **اعلان درون‌سایتی** (`Notification`): در زنگوله هدر و صفحه
  `/dashboard/notifications` نمایش داده می‌شود.
- **رویداد/اقدام سایت** (`NotificationEvent`): کاتالوگ اقدامات مانند
  «استعلام هویتی موفق» یا «تأیید کسب‌وکار».
- **قالب** (`NotificationTemplate`): متن آماده پیامک یا ایمیل با متغیرها.
- **اتصال قالب به رویداد** (`NotificationEventTemplate`): هر رویداد می‌تواند
  چند قالب داشته باشد و برای هر اتصال مشخص می‌شود همان قالب با **پیامک** و/یا
  **ایمیل** ارسال شود (`sendSms` / `sendEmail`). قالب ایمیل جداگانه ساخته
  نمی‌شود؛ یک قالب با همان متغیرها برای هر دو کانال استفاده می‌شود.
- **Outbox** (`OutboundMessage`): هر پیامک/ایمیل ارسالی با قیمت snapshot،
  وضعیت ارسال، شماره فاکتور و وضعیت کسر هزینه.

## ۲) قواعد کلیدی

- با وقوع هر رویداد، **همیشه** یک اعلان درون‌سایتی ساخته می‌شود.
- اگر رویداد غیرفعال باشد یا قالبی متصل نباشد، فقط اعلان درون‌سایتی ثبت
  می‌شود.
- قالب غیرفعال ارسال نمی‌شود.
- برای هر اتصال قالب به رویداد، کانال‌های فعال (`sendSms`/`sendEmail`) تعیین
  می‌کنندهٔ ارسال هستند؛ اگر هیچ‌کدام فعال نباشد ارسالی انجام نمی‌شود.
- اگر شماره موبایل/ایمیل کاربر ثبت نشده باشد، پیام با وضعیت `SKIPPED`
  ثبت می‌شود (برای audit) و ارسال نمی‌شود.
- اگر کانال (پیامک/ایمیل) توسط ادمین غیرفعال باشد، ارسال `SKIPPED` می‌شود.
- هزینه هر پیام موفق پس از `billingDelayMinutes` از کیف پول کسر می‌شود.
- در صورت کمبود موجودی:
  - اگر `stopSmsOnNegative` / `stopEmailOnNegative` فعال باشد، ارسال بعدی
    `SKIPPED` می‌شود.
  - در غیر این صورت ارسال انجام و بعداً کیف پول **منفی** می‌شود.
- پیام ناموفق هزینه‌ای ندارد (`billingStatus = SKIPPED`).
- هر کسر هزینه یک `WalletTransaction` از نوع `USAGE_CHARGE` با
  `reference = NTF-<outboundId>` (idempotent) و `invoiceNumber` در metadata
  ثبت می‌کند.

## ۳) مدل داده

```prisma
enum NotificationChannel { IN_APP SMS EMAIL }
enum OutboundMessageStatus { PENDING SENT FAILED SKIPPED }
enum NotificationBillingStatus { PENDING CHARGED FAILED SKIPPED }

model Notification {
  id         String
  userId     String
  eventKey   String?
  title      String
  body       String
  link       String?
  readAt     DateTime?
  archivedAt DateTime?
  metadata   Json?
  createdAt  DateTime
}

model NotificationEvent {
  id          String
  key         String @unique
  title       String
  description String?
  category    String @default("GENERAL")
  isActive    Boolean @default(true)
  templates   NotificationEventTemplate[]
}

model NotificationTemplate {
  id       String
  name     String
  channel  NotificationChannel
  subject  String?
  body     String
  bodyId   String?   // شناسه متن ملی‌پیامک (خط خدماتی اشتراکی)
  variables Json?    // ترتیب args مثل ["fullName", "eventTitle"]
  isActive Boolean @default(true)
}

model NotificationEventTemplate {
  id         String
  eventId    String
  templateId String
  sortOrder  Int @default(0)
  sendSms    Boolean @default(true)
  sendEmail  Boolean @default(false)
  @@unique([eventId, templateId])
}

model OutboundMessage {
  id                  String
  userId              String
  channel             NotificationChannel
  eventKey            String?
  templateId          String?
  recipient           String
  subject             String?
  body                String
  status              OutboundMessageStatus
  provider            String?
  providerMessageId   String?
  error               String?
  price               Int
  billingStatus       NotificationBillingStatus
  billingDueAt        DateTime?
  chargedAt           DateTime?
  invoiceNumber       String? @unique
  walletTransactionId String?
  sentAt              DateTime?
  createdAt           DateTime
}

model NotificationSetting { // id = "default"
  smsEnabled          Boolean @default(true)
  emailEnabled        Boolean @default(true)
  smsPrice            Int @default(0)
  emailPrice          Int @default(0)
  billingDelayMinutes Int @default(60)
  stopSmsOnNegative   Boolean @default(false)
  stopEmailOnNegative Boolean @default(false)
}
```

## ۴) رویدادهای پیش‌فرض

| کلید | عنوان | محل اتصال |
|---|---|---|
| `inquiry.identity.success` | استعلام هویتی موفق | پایان استعلام هویت |
| `inquiry.shahkar.success` | استعلام شاهکار موفق | پایان استعلام شاهکار |
| `inquiry.card.success` | استعلام کارت بانکی موفق | پایان استعلام کارت |
| `inquiry.license.success` | استعلام مجوز شغلی موفق | پایان استعلام مجوز |
| `business.approved` | تأیید کسب‌وکار | `adminSetStatus(ACTIVE)` |
| `business.rejected` | رد کسب‌وکار | `adminSetStatus(REJECTED)` |
| `post.approved` | تأیید پست کسب‌وکار | `PostsService.adminReview(approve)` |
| `post.rejected` | رد پست کسب‌وکار | `PostsService.adminReview(reject)` |
| `business.admin.invited` | دعوت به مدیریت کسب‌وکار | `BusinessAdminsService.invite` |
| `business.admin.activated` | فعال‌شدن دسترسی ادمین کسب‌وکار | `BusinessAdminsService.update` و `BusinessAccessService.activatePendingForUser` |
| `business.admin.revoked` | لغو دسترسی ادمین کسب‌وکار | `BusinessAdminsService.revoke` |
| `ticket.replied` | پاسخ جدید پشتیبانی | پاسخ ادمین به تیکت |
| `chat.message` | پیام جدید پشتیبانی آنلاین | پاسخ ادمین در چت |
| `user.registered` | ثبت‌نام کاربر | رزرو برای ثبت‌نام |
| `wallet.topup` | شارژ کیف پول | رزرو برای شارژ |
| `banner.cost.extra` | کسر مابه‌التفاوت هزینه بنر تبلیغاتی | `BannerAdsService.settleExtraCost` پس از ساخت واقعی بنر |

رویداد جدید را ادمین از پنل می‌سازد؛ برای اتصال آن به کد، کافی است
`NotificationsService.emit(eventKey, userId, context)` را در نقطه مناسب
فراخوانی کنید.

## ۵) API

### کاربر (`/me/notifications`)

| متد | مسیر | توضیح |
|---|---|---|
| GET | `/` | لیست اعلان‌ها (`archived=1` برای آرشیو) |
| GET | `/unread-count` | تعداد خوانده‌نشده |
| GET | `/messages?channel=SMS|EMAIL` | پیامک/ایمیل‌های ارسالی به کاربر |
| POST | `/read-all` | خواندن همه |
| POST | `/:id/read` | خواندن یک اعلان |
| POST | `/:id/archive` | آرشیو اعلان |

### ادمین (`/admin/notifications`)

| متد | مسیر | توضیح |
|---|---|---|
| GET/POST | `/events` | لیست/ایجاد رویداد |
| PATCH | `/events/:id` | ویرایش/فعال‌سازی رویداد |
| POST | `/events/:id/templates` | جایگزینی قالب‌های متصل (`templateIds[]`) |
| GET/POST | `/templates` | لیست/ایجاد قالب |
| PATCH | `/templates/:id` | ویرایش/فعال‌سازی قالب |
| GET | `/messages?channel=&status=&search=` | لیست پیامک/ایمیل ارسالی |
| GET | `/users/:userId` | تایم‌لاین اعلان‌ها و پیام‌های یک کاربر |
| GET/PATCH | `/settings` | تعرفه، مهلت کسر و کلیدهای توقف |

## ۶) رابط کاربری

- **زنگوله هدر** کنار دکمه روشن/تیره؛ Polling هر ۱۵ ثانیه، بدون رفرش صفحه.
- **صفحه آرشیو** `/dashboard/notifications` با تب‌های:
  اعلان‌ها، آرشیو اعلان‌ها، پیامک‌ها، ایمیل‌ها.
- **پنل ادمین** `/admin/notifications` با تب‌های:
  اقدامات سایت، قالب‌ها، پیامک‌های ارسالی، ایمیل‌های ارسالی، تنظیمات و تعرفه.
- در تب‌های **پیامک‌های ارسالی** و **ایمیل‌های ارسالی** جدول با صفحه‌بندی
  سمت سرور نمایش داده می‌شود (۵ مورد در هر صفحه، پارامترهای `page` و
  `pageSize` در `GET /admin/notifications/messages`).
- در تب **قالب‌ها**، قالب پیامک می‌تواند `bodyId` (شناسه متن ملی‌پیامک) و
  فهرست متغیرهای `{0}`، `{1}` … را داشته باشد؛ جزئیات در
  `docs/sms-melipayamak.md`.
- در تب **قالب‌ها** امکان **ویرایش** و **حذف** قالب وجود دارد.
- در تب **اقدامات سایت**، هنگام انتخاب هر قالب، دو تیک **پیامک** و **ایمیل**
  برای همان اقدام نمایش داده می‌شود.
- **صفحه کاربر در پنل ادمین** (`/admin/users/:id`) شامل بخش اعلان‌های کاربر و
  پیامک/ایمیل‌های ارسالی است؛ همهٔ بخش‌های لیستی این صفحه ۵ مورد در هر صفحه
  نمایش می‌دهند و صفحه‌بندی دارند.
- **صفحه `/admin/packages`** کارت «تعرفه پیامک و ایمیل» را نمایش می‌دهد.
- برچسب و رنگ وضعیت ارسال و وضعیت کسر هزینه در
  `apps/web/src/lib/notification-labels.ts` متمرکز شده‌اند.
- نشان وضعیت پیام ارسالی به‌صورت کامپوننت مشترک
  `OutboundStatusBadge` در `apps/web/src/components/notifications/` قرار دارد و
  هم کارت‌های کاربر و هم جدول ادمین از آن استفاده می‌کنند؛ نوار تب هر دو صفحه
  نیز `PanelTabs` مشترک (`apps/web/src/components/layout/panel-tabs.tsx`) است.
  کارت‌های کاربر (موبایل‌محور) و جدول ادمین (داده‌ای) عمداً جدا نگه داشته شده‌اند.

## ۷) متغیرهای قالب

در متن قالب می‌توان از این متغیرها استفاده کرد:

- `{{fullName}}` نام کاربر
- `{{phone}}` شماره موبایل
- `{{email}}` ایمیل
- `{{eventTitle}}` عنوان رویداد
- `{{message}}` پیام زمینه‌ای رویداد
- هر کلید اضافی که در `context` به `emit` داده شود.
- برای قالب‌های پیامک ملی‌پیامک (خط خدماتی اشتراکی) می‌توان از جای‌نگهدار
  موقعیتی `{0}`، `{1}` … استفاده کرد که با آرایهٔ `variables` قالب پر می‌شود
  (جزئیات در `docs/sms-melipayamak.md`).
- هر متغیر می‌تواند یک کلید داده (`fullName`، `phone`، …) یا **متن دلخواه**
  باشد؛ متن دلخواه عیناً جای‌گذاری می‌شود و متن داخل کوتیشن بدون کوتیشن.

## ۸) پیکربندی پیامک و ایمیل

- ایمیل: `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`,
  `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_FROM_NAME`.
- پیامک ملی‌پیامک (خط خدماتی اشتراکی): `MELIPAYAMAK_SHARED_URL`؛ قالب‌های
  دارای `bodyId` با `{ bodyId, to, args }` ارسال می‌شوند. راهنمای کامل:
  `docs/sms-melipayamak.md`.
- توکن انتهای `MELIPAYAMAK_SHARED_URL` همان توکن `MELIPAYAMAK_OTP_URL` است؛
  فقط مسیر `/api/send/shared/<token>` در برابر `/api/send/otp/<token>` تفاوت
  دارد. پاسخ موفق `recId` را در `providerMessageId` ذخیره می‌کند.
- پیامک عادی: `SMS_SEND_URL` (یا `MELIPAYAMAK_SEND_URL`) که باید
  `POST { to, text, from? }` را بپذیرد؛ `SMS_SEND_TOKEN` اختیاری،
  `SMS_FROM` اختیاری.
- OTP پیامک همچنان از `MELIPAYAMAK_OTP_URL` (و در صورت نیاز
  `MELIPAYAMAK_OTP_WITH`) جدا است؛ راهنمای کامل: `docs/sms-melipayamak.md`.
- در پروداکشن، این کلیدها باید در `.env` سرور ست و پس از آن کانتینر API
  recreate شود؛ تغییر `.env` لوکال یا فقط ری‌استارت بدون recreate کافی نیست.
- بدون `SMS_SEND_URL` ارسال پیامک `FAILED` می‌شود ولی اعلان درون‌سایتی و
  ایمیل مستقل کار می‌کند.

### ۸-۱) احراز هویت دامنه‌ی ایمیل (SPF/DKIM/DMARC)

وضعیت فعلی DNS (بازبینی ۲۰۲۶-۱۲-۲۷، یافتهٔ SEC-18 در
`docs/security-testing.md`): `SPF = "v=spf1 mx ~all"` و
`DMARC = "v=DMARC1; p=none; rua=mailto:dmarc@shomalicard.ir"`؛ رکورد DKIM
برای سلکتور پیش‌فرض دیده نشد. یعنی ایمیل‌های پلتفرم (اعلان‌ها/تأییدها) در
معرض جعل (spoofing) هستند و گزارش‌های `rua` هنوز اجباری نشده‌اند.

اقدام لازم (در پنل DNS، نه در کد): SPF با `-all` و فهرست دقیق فرستنده‌ها،
روشن‌کردن DKIM نزد ارائه‌دهندهٔ ایمیل (Chabokan) و سپس ارتقای DMARC به
`p=quarantine` و در نهایت `p=reject`. پس از آن، ارسال هر ایمیل جدید باید
`dkim=pass` و `spf=pass` بدهد تا `MAIL_FROM` همچنان معتبر بماند.

## ۹) کارگر کسر هزینه

- `NotificationsService` در `onModuleInit` یک تایمر ۶۰ ثانیه‌ای (unref) اجرا
  می‌کند و پیام‌های `PENDING` با `billingDueAt <= now` را پردازش می‌کند.
- در محیط چندنمونه‌ای، برای جلوگیری از اجرای هم‌زمان از قفل Redis یا یک
  worker جدا استفاده کنید؛ `reference = NTF-<id>` مانع کسر تکراری می‌شود.

## ۹-۱) ثبت در تاریخچهٔ سیستم

- هر اعلان درون‌سایتی که با `NotificationsService.emit` ساخته می‌شود با اقدام
  `notification.emit` در `audit_logs` ثبت می‌شود (عنوان، شناسهٔ کاربر هدف و
  `eventKey`/لینک در metadata).
- رکورد تاریخچه FK به `users` ندارد و با حذف کاربر از بین نمی‌رود؛ جزئیات در
  `docs/audit-log.md`.

## ۱۰) قانون به‌روزرسانی

هر تغییر در رویدادها، قالب‌ها، تعرفه، مهلت کسر، رفتار منفی‌شدن کیف پول،
مسیرهای API یا UI باید **در همین فایل** ثبت شود. تغییرات مشترک با پشتیبانی
در `docs/support-system.md` نیز به‌روزرسانی می‌شود.

> 🔒 **یادداشت امنیتی (SEC-07):** مهاجرت یک‌بارهٔ قالب‌های قدیمی
> (`migrateTemplateChannels` در `apps/api/src/modules/notifications/notifications.service.ts`)
> برای جلوگیری از هرگونه امکان تزریق SQL، با `prisma.$executeRaw` (tagged
> template) اجرا می‌شود، نه `$executeRawUnsafe`. رفتار و نتیجهٔ مهاجرت تغییری
> نداشته است.
