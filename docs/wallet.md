# کیف پول (Wallet) — طراحی، امنیت و راهنمای یکپارچه‌سازی

این سند ساختار کیف پول شمالی‌کارت را برای استفاده در سایر برنامه‌ها و سرویس‌ها
توصیف می‌کند. اصل حاکم بر طراحی: **موجودی هرگز مستقیم و بدون ثبت دفتر
(ledger) تغییر نمی‌کند.**

## مدل داده

سه جدول اصلی:

- `wallets` — یک ردیف به‌ازای هر کاربر (`userId` یکتا).
  - `balance` موجودی کش‌شده به تومان (عدد صحیح).
  - `currency` پیش‌فرض `IRT`.
  - `isActive` فعال/غیرفعال بودن کیف پول همان کاربر.
  - `version` شمارنده قفل خوش‌بینانه که با هر تغییر موجودی یک واحد زیاد می‌شود.
  - **اتصال به کد ملی:** چون `User.nationalId` یکتاست و هر کیف پول به یک
    `userId` وصل است، کیف پول عملاً به کد ملی همان کاربر گره خورده است. کیف پول
    تا وقتی `User.identityVerifiedAt` ست نشده باشد **فعال نمی‌شود** (بخش
    «فعال‌سازی کیف پول با کد ملی»).
- `wallet_transactions` — دفتر تغییرات فقط-افزودنی (append-only).
  - `amount` علامت‌دار: مثبت = بستانکار، منفی = بدهکار (تومان).
  - `balanceBefore` / `balanceAfter` مانده قبل و بعد از تراکنش.
  - `reference` کلید یکتای idempotency (ارجاع درگاه، شناسه ادمین، کلید مصرف…).
  - `type`: `TOPUP | ADMIN_CREDIT | ADMIN_DEBIT | USAGE_CHARGE | TRANSFER_OUT | TRANSFER_IN | REFUND | ADJUSTMENT`.
  - `status`: `PENDING | COMPLETED | FAILED | REVERSED`.
  - `createdBy` شناسه ادمین در عملیات دستی، `metadata` برای داده اضافی.
- `wallet_settings` — یک ردیف سراسری (`id = "default"`).
  - `isEnabled` فعال/غیرفعال بودن کیف پول برای همه کاربران.
  - `minTopup` / `maxTopup` حداقل و حداکثر مبلغ هر واریز.
  - `maxBalance` سقف موجودی مجاز.

## قواعد امنیتی (Best practices)

1. **مبلغ فقط سمت سرور محاسبه می‌شود.** کلاینت صرفاً «مبلغ درخواستی واریز» را
   می‌فرستد؛ هر مبلغ مصرف/کسر باید از منطق دامنه (قیمت اشتراک، نرخ ساعتی) بیاید.
2. **تراکنش اتمیک + قفل ردیف.** هر تغییر موجودی داخل
   `prisma.$transaction(..., { isolationLevel: Serializable })` انجام می‌شود و
   ابتدا ردیف کیف پول با `SELECT ... FOR UPDATE` قفل می‌شود. بنابراین دو درخواست
   هم‌زمان نمی‌توانند موجودی را دوبار خرج کنند.
3. **Idempotency با `reference` یکتا.** تکرار callback درگاه یا retry شبکه باعث
   واریز دوباره نمی‌شود؛ اگر `reference` موجود باشد همان تراکنش برگردانده می‌شود.
4. **تایید سمت سرور درگاه.** مبلغ و وضعیت پرداخت از payload درگاه با مبلغ
   تراکنش مقایسه و سپس با API درگاه verify می‌شود؛ به پارامترهای کلاینت اعتماد
   نمی‌شود.
5. **عدم امکان موجودی منفی (با یک استثنای کنترل‌شده).** قبل از کسر،
   `balanceAfter >= 0` بررسی می‌شود، مگر در کسر خودکار مابه‌التفاوت هزینه واقعی
   ساخت بنر تبلیغاتی که با `allowNegative: true` و مرجع یکتای
   `BAN-EXTRA-{bannerAdId}` ثبت می‌شود تا کاربر بدهکار شود.
6. **سقف‌ها.** `minTopup`، `maxTopup` و `maxBalance` هم در درخواست واریز و هم در
   عملیات ادمین رعایت می‌شوند.
7. **کنترل دسترسی.** مسیرهای کاربر با `JwtAuthGuard` و مسیرهای ادمین با
   `JwtAuthGuard + RolesGuard(Role=ADMIN)` محافظت می‌شوند. CSRF به‌صورت سراسری
   اعمال می‌شود.
8. **دفتر حسابرسی.** هیچ ردیفی از `wallet_transactions` حذف یا ویرایش نمی‌شود؛
   اصلاح با ثبت تراکنش `ADJUSTMENT` انجام می‌شود. `balanceBefore/After` امکان
   بازسازی کامل دفتر را می‌دهد.
9. **فعال/غیرفعال.** کیف پول سراسری (`settings.isEnabled`)، هر کاربر
   (`wallets.isActive`) و **تأیید کد ملی** (`User.identityVerifiedAt`) جدا
   کنترل می‌شوند؛ عملیات ادمین (و بدهکارکردن پس از سرویس مثل شارژ اضافه بنر یا
   هزینهٔ اعلان) حتی روی کیف پول غیرفعال/تأییدنشده ثبت می‌شود، ولی واریز و
   مصرف کاربر مسدود است. `effectiveActive` در پاسخ `/api/me/wallet` برابر
   `settings.isEnabled && wallet.isActive && identityVerified` است.
10. **انتقال کیف به کیف.** انتقال فقط با **کد ملی** و پس از **تأیید هویت
    دریافت‌کننده** (نمایش نام/کد ملی/موبایل ماسک‌شده) انجام می‌شود. هر دو کیف
    پول در یک تراکنش `Serializable` و به‌ترتیب قطعی `userId` قفل می‌شوند تا
    deadlock رخ ندهد؛ یک ردیف `TRANSFER_OUT` (منفی) و یک ردیف `TRANSFER_IN`
    (مثبت) با `metadata.transferId` مشترک ثبت می‌شود. انتقال به خود، به حساب
    تأییدنشده، با موجودی ناکافی یا عبور از `maxBalance` رد می‌شود.

## فعال‌سازی کیف پول با کد ملی

- کیف پول هر کاربر فقط پس از **تأیید کد ملی** (`identityVerifiedAt` در نتیجهٔ
  استعلام هویتی) فعال می‌شود؛ پیش از آن `effectiveActive = false` است و
  `POST /api/me/wallet/topup`، پرداخت از کیف پول و انتقال اعتبار با پیام فارسی
  «کیف پول پس از تایید کد ملی فعال می‌شود…» رد می‌شوند.
- `GET /api/me/wallet` علاوه بر `effectiveActive`، فیلدهای `identityVerified` و
  `minTransfer` را هم برمی‌گرداند تا UI پیام درست را نشان دهد.
- چون کیف پول به `userId` و `userId` به `nationalId` یکتا وصل است، ادغام حساب
  (شمارهٔ جدید با کد ملی موجود) موجودی کیف پول حساب موقت را با دو ردیف
  `TRANSFER_OUT`/`TRANSFER_IN` (مرجع `MERGE-{userId}-OUT|IN`) به کیف پول حساب
  اصلی منتقل می‌کند.

## APIهای کاربر

| متد | مسیر | توضیح |
| --- | --- | --- |
| GET | `/api/me/wallet` | موجودی، تنظیمات، وضعیت فعال و ۱۰ تراکنش آخر |
| GET | `/api/me/wallet/transactions?page=&pageSize=&type=` | لیست صفحه‌بندی‌شده تراکنش‌ها |
| POST | `/api/me/wallet/topup` | بدنه `{ "amount": 50000 }`؛ خروجی `{ paymentUrl }` |
| GET | `/api/me/wallet/transfer/lookup?nationalId=0012345679` | بررسی هویت دریافت‌کننده (نام، کد ملی، موبایل ماسک‌شده) |
| POST | `/api/me/wallet/transfer` | بدنه `{ "nationalId", "amount", "expectedFullName?", "idempotencyKey?" }` |
| GET/POST | `/api/payments/payping/wallet` | callback درگاه (عمومی، بر اساس reference) |

## APIهای ادمین

| متد | مسیر | توضیح |
| --- | --- | --- |
| GET | `/api/admin/wallet/settings` | خواندن تنظیمات سراسری |
| PATCH | `/api/admin/wallet/settings` | `{ isEnabled, minTopup, maxTopup, maxBalance }` |
| GET | `/api/admin/wallet/wallets?search=&page=&pageSize=` | لیست کیف پول‌ها |
| GET | `/api/admin/wallet/wallets/:userId` | جزئیات کیف پول و ۵۰ تراکنش آخر |
| POST | `/api/admin/wallet/wallets/:userId/credit` | `{ amount, description? }` |
| POST | `/api/admin/wallet/wallets/:userId/debit` | `{ amount, description? }` |
| PATCH | `/api/admin/wallet/wallets/:userId/status` | `{ isActive }` |
| GET | `/api/admin/wallet/transactions?type=&page=&pageSize=` | همه تراکنش‌ها |

## رابط کاربری

- جدول تراکنش‌ها در همه‌جا از کامپوننت مشترک
  `apps/web/src/components/wallet/wallet-transactions-table.tsx` استفاده می‌کند
  (ستون‌های نوع، مبلغ، مانده و تاریخ؛ در پنل ادمین ستون کاربر هم اضافه می‌شود).
- صفحه‌بندی مشترک در `apps/web/src/components/ui/pagination.tsx` است و در
  جدول‌های زیر استفاده می‌شود:
  - `/admin/wallets` تب «تراکنش‌ها»: ۵ مورد در هر صفحه (صفحه‌بندی سمت سرور).
  - `/dashboard/wallet` تب «تراکنش‌ها»: ۱۰ مورد در هر صفحه (صفحه‌بندی سمت سرور).
  - `/dashboard/wallet` تب «کیف پول» بخش «آخرین تراکنش‌ها»: ۵ مورد آخر.
  - `/admin/users/:id` بخش «تراکنش‌های کیف پول»: ۵ مورد در هر صفحه همراه با
    نمایش موجودی کیف پول در کارت اطلاعات کاربر.
- `GET /api/admin/users/:id` علاوه بر اطلاعات کاربر، فیلدهای `wallet` (موجودی و
  وضعیت) و `walletTransactions` (تا ۱۰۰ تراکنش آخر) را برمی‌گرداند.
- صفحهٔ `/dashboard/wallet` سه تب دارد: «کیف پول»، «انتقال اعتبار» و
  «تراکنش‌ها». تب انتقال ابتدا کد ملی را بررسی می‌کند، هویت دریافت‌کننده را
  نمایش می‌دهد و پس از تأیید کاربر، مبلغ را با `expectedFullName` و
  `idempotencyKey` ارسال می‌کند. اگر کد ملی کاربر تأیید نشده باشد، به‌جای فرم
  شارژ/انتقال پیام «کیف پول پس از تأیید کد ملی فعال می‌شود» با لینک
  `/dashboard/inquiries` نمایش داده می‌شود.

## استفاده در سایر برنامه‌ها

سرویس `WalletService` قابل تزریق است و دو متد کلیدی دارد:

```ts
// بستانکار/بدهکار کردن با کلید idempotency
await wallet.applyEntry(userId, +amount, {
  type: "ADMIN_CREDIT",
  reference: "unique-key",
  description: "…",
});

// کسر مصرف که در صورت موجودی ناکافی خطا نمی‌دهد (null برمی‌گرداند)
const entry = await wallet.tryChargeUsage(
  userId,
  amount,
  `usage-${resourceId}-${periodKey}`,
  "مصرف سرویس",
);
```

قواعد یکپارچه‌سازی برای برنامه‌های دیگر:

- همیشه یک `reference` یکتا و قابل بازتولید برای هر عملیات بسازید
  (مثلاً `invoiceId` یا `subscriptionId + timestamp`).
- برای مصرف دوره‌ای، کلید را بر اساس «بازه» بسازید تا اجرای دوباره cron باعث
  کسر تکراری نشود.
- مبلغ را از منبع معتبر سمت سرور بگیرید، نه از ورودی کاربر.
- برای گزارش‌گیری، از `wallet_transactions` استفاده کنید و `balance` را فقط
  به‌عنوان مقدار کش‌شده در نظر بگیرید.

## اتصال به اشتراک ساعتی (Pay-per-use)

اشتراک ساعتی فروشگاه بر پایه همین کیف پول کار می‌کند:

- نرخ ساعتی = `قیمت ماهانه / (۳۰×۲۴) × (۱ + درصد گران‌تر/۱۰۰)`.
- هنگام شروع، یک ساعت از کیف پول کسر می‌شود.
- در هر بازدید عمومی از کسب‌وکار، سرویس `chargeHourlyUsageIfDue` ساعت‌های
  سپری‌شده را یک‌بار (با قفل روی `lastChargedAt`) از کیف پول کسر می‌کند.
- در صورت ناکافی بودن موجودی، اشتراک به `EXPIRED` تغییر می‌کند.

## پرداخت استعلام‌ها از کیف پول

- در `/dashboard/inquiries` کاربر می‌تواند هزینهٔ استعلام‌های در انتظار را
  به‌جای درگاه بانکی از کیف پول بپردازد
  (`POST /api/me/inquiries/pay` با `{ "method": "wallet" }`).
- کسر موجودی با `WalletService.applyEntry` و نوع `USAGE_CHARGE`،
  `gateway = "WALLET"` و `reference = InquiryOrder.reference` ثبت می‌شود؛
  بنابراین تکرار درخواست باعث کسر دوباره نمی‌شود.
- اگر کیف پول سراسری یا کیف پول کاربر غیرفعال باشد، یا موجودی کافی نباشد،
  سفارش `FAILED` و درخواست‌های استعلام به حالت «در انتظار پرداخت» برمی‌گردند
  و خطای فارسی به کاربر نمایش داده می‌شود.
- انتخاب روش پرداخت در UI با کامپوننت مشترک
  `apps/web/src/components/ui/payment-methods.tsx` انجام می‌شود که موجودی
  کیف پول و مبلغ کسری را نمایش می‌دهد.

## تاریخچهٔ سیستم (Audit Log)

- هر ردیف دفتر کیف پول پس از ثبت تراکنش با اقدام `wallet.<type>` (مثلاً
  `wallet.topup`، `wallet.usage_charge`، `wallet.transfer_out`) در
  `audit_logs` ثبت می‌شود؛ شامل مبلغ، مانده بعد و توضیح کوتاه.
- رویدادهای `wallet.topup.request`، `wallet.topup.complete`،
  `wallet.transfer` (با هویت دریافت‌کننده)، `wallet.settings.update` و
  `wallet.admin.status` هم ثبت می‌شوند.
- رکوردهای تاریخچه به `users` FK ندارند و با حذف کاربر باقی می‌مانند؛ جزئیات
  در `docs/audit-log.md`.

## مهاجرت

```bash
npx prisma db push      # یا prisma migrate deploy در محیط تولید
npx prisma generate
```

جدول `wallet_settings` در اولین فراخوانی به‌صورت خودکار با مقدار پیش‌فرض ساخته
می‌شود؛ نیازی به seed جداگانه نیست.
