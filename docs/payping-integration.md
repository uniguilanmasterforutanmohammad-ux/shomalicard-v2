# راهنمای راه‌اندازی درگاه پرداخت پی‌پینگ

این سند برای **ایجنت** یا هر توسعه‌دهنده‌ای است که می‌خواهد درگاه پرداخت
[پی‌پینگ](https://www.payping.ir) را در یک پروژهٔ Node.js/NestJS راه‌اندازی
کند. همهٔ نمونه‌ها بر پایهٔ **API نسخهٔ ۳** (`/v3/pay`) هستند که در نمونهٔ
رسمی [JS-Basic-Example-Payment](https://github.com/payping/JS-Basic-Example-Payment)
استفاده شده است.

> ⚠️ توکن فقط **سمت سرور**؛ هرگز در `NEXT_PUBLIC_*`، باندل مرورگر یا مخزن
> کد قرار نگیرد.

---

## ۱) متغیرهای محیطی

```dotenv
# آدرس پایهٔ API پی‌پینگ
PAYPING_BASE_URL=https://api.payping.ir

# توکن از پنل پی‌پینگ (بخش Developers ← Tokens)
PAYPING_TOKEN=

# مهلت درخواست‌های خروجی (میلی‌ثانیه)
PAYPING_TIMEOUT_MS=30000

# آدرس عمومی سامانه برای ساخت returnUrl (باید از اینترنت قابل دسترس باشد)
PUBLIC_BASE_URL=https://example.com

# مبدا وب برای ریدایرکت کاربر پس از تایید (اولین مقدار APP_ORIGIN)
APP_ORIGIN=https://example.com
```

اگر از OAuth پی‌پینگ (authorization-code + PKCE) استفاده می‌کنید، این سه کلید
هم لازم‌اند؛ اما **برای پرداخت معمولی لازم نیستند**:

```dotenv
PAYPING_OAUTH_CLIENT_ID=
PAYPING_OAUTH_CLIENT_SECRET=
PAYPING_OAUTH_REDIRECT_URI=
```

---

## ۲) جریان پرداخت (API v3)

1. سرور با `POST /v3/pay` یک دستور پرداخت می‌سازد و پاسخ شامل
   `paymentCode` و `url` است.
2. کاربر را به همان `url` ریدایرکت کنید.
3. پس از پرداخت، پی‌پینگ نتیجه را با یک **POST فرم** به `returnUrl` می‌فرستد:
   - `status`: `1` موفق، `0` ناموفق/لغو
   - `errorCode`: در موفقیت خالی
   - `data`: رشتهٔ JSON شامل `clientRefId`، `paymentCode`، `paymentRefId`،
     `amount`، `gatewayAmount`، `cardNumber`، `cardHashPan`
4. اگر `status === "1"` بود، با `POST /v3/pay/verify` تراکنش را نهایی کنید.

> ⏱️ اگر verify ظرف **۱۰ دقیقه** انجام نشود، تراکنش باطل و مبلغ به پرداخت‌کننده
> برگشت داده می‌شود.

### ۲-۱) ساخت پرداخت

```http
POST https://api.payping.ir/v3/pay
Authorization: Bearer <PAYPING_TOKEN>
Content-Type: application/json

{
  "amount": 490000,
  "returnUrl": "https://example.com/api/payments/payping/callback",
  "clientRefId": "TRX-ABC123",
  "payerIdentity": "09121234567",
  "payerName": "علی رضایی",
  "description": "خرید بسته مدیریت"
}
```

پاسخ موفق (`200`):

```json
{
  "paymentCode": "a1b2c3",
  "url": "https://api.payping.ir/v3/pay/gotoipg/a1b2c3",
  "amount": 490000,
  "gatewayAmount": 490000
}
```

نکته‌ها:

- **مبلغ به تومان** است (نه ریال).
- `clientRefId` شناسهٔ یکتای سفارش شماست؛ آن را در دیتابیس ذخیره کنید تا در
  بازگشت بتوانید رکورد را پیدا کنید.
- `payerIdentity` معمولاً شمارهٔ موبایل یا ایمیل پرداخت‌کننده است.
- فیلدهای اختیاری: `nationalCode`، `isReversible` (امکان بازگشت وجه تا ۳۰
  دقیقه پس از verify)، `isBlocked` (برای تسهیم پس از پرداخت).

### ۲-۲) تایید پرداخت

```http
POST https://api.payping.ir/v3/pay/verify
Authorization: Bearer <PAYPING_TOKEN>
Content-Type: application/json

{
  "paymentRefId": "123456789",
  "paymentCode": "a1b2c3",
  "amount": 490000
}
```

پاسخ موفق (`200`) شامل مبلغ، شمارهٔ کارت ماسک‌شده، `clientRefId` و کارمزدهاست.

حالت‌های خاص:

| وضعیت | معنا | کار درست |
|---|---|---|
| `200` | تایید موفق | سفارش را PAID کنید |
| `409` با `metaData.code = 110` | قبلاً verify شده | موفق در نظر بگیرید (idempotent) |
| `202` یا `502` | در حال پردازش | چند لحظه بعد دوباره verify کنید |
| `400` | ورودی/مبلغ نامعتبر | خطا را لاگ کنید؛ کاربر را به صفحهٔ ناموفق ببرید |

### ۲-۳) ریدایرکت پس از پرداخت اشتراک فروشگاه

پرداخت‌های `kind = STORE` به کسب‌وکار (`payment.businessId`) گره خورده‌اند و
پس از تایید یا خطا، کاربر به صفحهٔ اشتراک همان کسب‌وکار هدایت می‌شود:

- موفق: `/business/{businessId}/subscription?payment=success`
- ناموفق: `/business/{businessId}/subscription?payment=failed`
- اگر `businessId` در دسترس نباشد: `/business?payment=...`

صفحهٔ `/store/subscription` دیگر رابط مدیریت اشتراک نیست و به `/business`
ریدایرکت می‌شود؛ تمدید و ارتقا فقط داخل پنل هر کسب‌وکار انجام می‌شود.

### ۲-۴) ریدایرکت پرداخت بنر تبلیغاتی

پرداخت‌های `kind = BANNER_AD` با `packageId` برابر شناسهٔ `BannerAd` ثبت
می‌شوند. سفارش بنر ابتدا با `prepare` در وضعیت `DRAFT` ساخته می‌شود و پس از
verify، به `PAID` می‌رود. ساخت بنر با هوش مصنوعی فقط پس از این مرحله و با
فراخوانی `POST /businesses/mine/:businessId/banner-ads/:id/generate` انجام
می‌شود و نتیجه به `PENDING_REVIEW` می‌رود. کاربر به تب بنر در صفحهٔ افزایش
بازدید همان کسب‌وکار هدایت می‌شود:

- موفق: `/business/{businessId}/boosts?tab=banner-ads&payment=success`
- ناموفق: `/business/{businessId}/boosts?tab=banner-ads&payment=failed`

اگر ادمین بنر را رد کند، مبلغ پرداختی به کیف پول کاربر برمی‌گردد و رکورد
`Payment` با وضعیت `REFUNDED` علامت‌گذاری می‌شود.

---

## ۳) پیاده‌سازی مرجع (Node.js خالص)

```ts
const BASE = process.env.PAYPING_BASE_URL ?? "https://api.payping.ir";
const TOKEN = process.env.PAYPING_TOKEN ?? "";

async function paypingPost<T>(path: string, body: unknown): Promise<{
  status: number;
  data: T | null;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${TOKEN}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    return { status: response.status, data: text ? JSON.parse(text) : null };
  } catch {
    return { status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

// ساخت پرداخت
const created = await paypingPost<{ url: string; paymentCode: string }>(
  "/v3/pay",
  {
    amount: 490000,
    returnUrl: `${process.env.PUBLIC_BASE_URL}/api/payments/payping/callback`,
    clientRefId: "TRX-ABC123",
    payerIdentity: "09121234567",
  },
);
if (created.status === 200 && created.data?.url) {
  // redirect کاربر به created.data.url
}

// روی returnUrl (فرم POST پی‌پینگ)
function parseCallback(body: Record<string, string>) {
  const data = JSON.parse(body.data || "{}");
  return {
    status: Number(body.status),
    errorCode: body.errorCode,
    clientRefId: data.clientRefId as string,
    paymentCode: data.paymentCode as string,
    paymentRefId: data.paymentRefId as string,
    amount: Number(data.amount),
  };
}

// تایید
const verified = await paypingPost("/v3/pay/verify", {
  paymentRefId: callback.paymentRefId,
  paymentCode: callback.paymentCode,
  amount: expectedAmountFromDatabase,
});
```

---

## ۴) نکات امنیتی

- **مبلغ را از دیتابیس** بخوانید؛ هرگز به `amount` ورودی کاربر یا مقدار
  بازگشتی از درگاه اعتماد نکنید. مبلغ بازگشتی را با سفارش مقایسه کنید.
- `clientRefId` را یکتا و غیرقابل حدس بسازید (مثلاً `TRX-<random>`).
- قبل از فعال‌سازی سفارش، حتماً `verify` را صدا بزنید؛ `status=1` تنها کافی
  نیست.
- عملیات فعال‌سازی را **idempotent** کنید: فقط اگر سفارش هنوز `PENDING` است
  آن را `PAID` کنید (مثلاً با `UPDATE ... WHERE status='PENDING'`).
- در لاگ‌ها توکن و داده‌های حساس (کد ملی/کارت) را ماسک کنید.
- مسیر callback باید از CSRF مستثنی باشد، چون فرم از دامنهٔ پی‌پینگ می‌آید و
  کوکی/توکن مرورگر همراه ندارد.
- `returnUrl` باید HTTPS و از اینترنت قابل دسترس باشد.

---

## ۵) تست و عیب‌یابی

- برای صحت توکن، یک پرداخت واقعی با مبلغ کم (مثلاً ۱٬۰۰۰ تومان) انجام دهید؛
  پی‌پینگ sandbox عمومی ندارد.
- اگر `401` گرفتید: توکن خالی/نامعتبر است.
- اگر `403` با پیام `Client IP is not allowed` گرفتید: IP خروجی سرور را در
  پنل پی‌پینگ (بخش محدودیت IP توکن) اضافه کنید. این خطا از سمت شبکه/سرور است،
  نه از کد.
- اگر `400` گرفتید: بدنهٔ درخواست یا مبلغ نامعتبر است.
- اگر کاربر به `returnUrl` برنگشت: `PUBLIC_BASE_URL` و دسترس‌پذیری مسیر را
  بررسی کنید.
- اگر verify با `409/110` برگشت: تراکنش قبلاً تایید شده؛ دوباره فعال‌سازی
  نکنید.
- اگر verify با `202/502` برگشت: چند ثانیه بعد دوباره تلاش کنید.

---

## ۶) چک‌لیست استقرار

- [ ] `PAYPING_TOKEN` معتبر در `.env` سرور.
- [ ] `PAYPING_BASE_URL=https://api.payping.ir`.
- [ ] `PUBLIC_BASE_URL` روی دامنهٔ HTTPS واقعی تنظیم شده است.
- [ ] مسیر callback از CSRF مستثنی است و به API می‌رسد.
- [ ] مبلغ از دیتابیس خوانده و با پاسخ درگاه مقایسه می‌شود.
- [ ] فعال‌سازی سفارش idempotent است.
- [ ] توکن در سمت کلاینت لو نرفته است.

---

## ۷) منابع

- مستندات رسمی: <https://docs.payping.ir/>
- نمونهٔ رسمی Node.js: <https://github.com/payping/JS-Basic-Example-Payment>
- پنل دریافت توکن: <https://www.payping.ir>
