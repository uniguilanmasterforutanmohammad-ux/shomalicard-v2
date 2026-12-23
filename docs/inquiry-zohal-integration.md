# راهنمای اتصال به سرویس استعلام زحل

این سند برای **ایجنت** (یا هر توسعه‌دهنده‌ای) نوشته شده تا فقط با دریافت فایل
`.env` بتواند سرویس استعلام **زحل** را روی هر پروژه‌ای راه‌اندازی کند. زحل
وب‌سرویس‌های احراز هویت، بانکی و خدماتی را با یک قرارداد یکسان ارائه می‌دهد.

> ⚠️ هیچ مقدار محرمانه‌ای در این فایل نیست. همه‌چیز از `.env` خوانده می‌شود.
> توکن را در کد هاردکد یا کامیت نکنید و هرگز در سمت مرورگر استفاده نکنید.

---

## ۱) متغیرهای محیطی موردنیاز (`.env`)

```dotenv
# آدرس پایه
ZOHAL_BASE_URL=https://service.zohal.io

# توکن Bearer؛ از داشبورد زحل (https://dashboard.zohal.io) ساخته می‌شود
ZOHAL_TOKEN=

# مهلت درخواست‌های خروجی (میلی‌ثانیه)
INQUIRY_TIMEOUT_MS=30000
```

---

## ۲) معماری و قرارداد پایه

- **Base URL:** `ZOHAL_BASE_URL` (پیش‌فرض `https://service.zohal.io`).
- **احراز هویت:** هدر `Authorization: Bearer <ZOHAL_TOKEN>`.
- **مسیرها:** زیر `https://service.zohal.io/api/v0/services/inquiry/...`
  (مسیر کامل هر سرویس در جدول بخش ۴ آمده است).
- **متد:** `POST` با بدنهٔ JSON (به‌جز چند سرویس خاص مثل OTP صوتی/اعتبارسنجی
  که مسیر متفاوت دارند).

### ۲-۱) قرارداد پاسخ

زحل پاسخ را در یک پوشش یکسان برمی‌گرداند:

```json
{
  "result": 1,
  "response_body": {
    "data": { "matched": true },
    "message": "موفق",
    "error_code": null
  }
}
```

- `result === 1` یعنی **موفق**. مقدارهای دیگر (مثلاً `6`) یعنی خطا.
- `response_body.data` نتیجهٔ اصلی است.
- `response_body.message` پیام فارسی.
- `response_body.error_code` کد خطای منطقی (`required`، `not_authenticated`
  و ...)؛ در موفقیت `null`.

### ۲-۲) نمونهٔ خطا

```json
{ "response_body": { "data": {}, "message": "mobile: این مقدار لازم است.", "error_code": "required" }, "result": 6 }
```

- بدون هدر احراز هویت → HTTP `401` و `error_code: "not_authenticated"`.
- بدنهٔ ناقص → HTTP `400` و `error_code: "required"`.

---

## ۳) تست اتصال بدون هزینه

زحل Echo رایگان ندارد؛ اما می‌توانید **بدون هزینه** صحت توکن را بسنجید: یک
درخواست با بدنهٔ **خالی** به یک سرویس بفرستید. اگر توکن درست باشد، پاسخ
`400` با `error_code: "required"` است (اعتبارسنجی قبل از شارژ انجام می‌شود)؛
اگر توکن غلط باشد `401` با `not_authenticated` می‌گیرید.

```bash
curl -X POST "$ZOHAL_BASE_URL/api/v0/services/inquiry/shahkar" \
  -H "Authorization: Bearer $ZOHAL_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

> 💰 **هزینه:** سرویس‌های استعلام **دارای هزینه** هستند. برای صحت عملکرد فقط
> **یک** استعلام پولی (مثلاً شاهکار) انجام دهید و از فراخوانی تکراری پرهیز کنید.

### ۳-۱) منبع مستندات فنی

فهرست کامل و پارامترها به‌صورت JSON در دسترس است:

```bash
curl "$ZOHAL_BASE_URL/api/v0/services/docs/"
```

---

## ۴) فهرست سرویس‌ها

| دسته | نام | نامک | مسیر | پارامترها |
|---|---|---|---|---|
| احراز هویت | استعلام شاهکار (تطابق شماره موبایل با کد ملی) | `shahkar-inquiry` | `/api/v0/services/inquiry/shahkar` | `mobile`، `national_code` |
| استعلام بانکی | تبدیل شماره کارت به شبا | `convert-card-to-iban` | `/api/v0/services/inquiry/card_to_iban` | `card_number` |
| استعلام بانکی | استعلام نام صاحب حساب با شماره شبا | `iban-inquiry` | `/api/v0/services/inquiry/iban` | `iban`، `separated` |
| احراز هویت | وب‌سرویس OCR کارت ملی (API استخراج اطلاعات) | `ocr-for-id-card` | `/api/v0/services/inquiry/national_card_ocr` | `national_card_back`، `national_card_front` |
| احراز هویت | استعلام شرکت با شناسه ملی | `company-inquiry` | `/api/v0/services/inquiry/company_inquiry` | `national_id` |
| استعلام خدماتی | استعلام آدرس با کد پستی | `postal-code-inquiry` | `/api/v0/services/inquiry/postal_code_inquiry` | `postal_code` |
| استعلام خدماتی | وب‌سرویس استعلام خلافی خودرو (API) | `vehicle-inquiry-total-violations` | `/api/v0/services/inquiry/vehicle_inquiry/total_violations` | `national_code`، `mobile`، `plate_number`، `region_code` |
| استعلام خدماتی | وب‌سرویس استعلام خلافی خودرو با جزئیات (API) | `vehicle-inquiry-violations-details` | `/api/v0/services/inquiry/vehicle_inquiry/violations_details` | `national_code`، `mobile`، `plate_number`، `region_code` |
| احراز هویت | وب‌سرویس تطابق شماره کارت و کد ملی (API) | `match-payment-card-number-and-id-number` | `/api/v0/services/inquiry/check_card_with_national_code` | `national_code`، `birth_date`، `card_number` |
| احراز هویت | وب‌سرویس تطابق شبا و کد ملی (API) | `match-iban-and-id-number` | `/api/v0/services/inquiry/check_iban_with_national_code` | `national_code`، `birth_date`، `IBAN` |
| استعلام خدماتی | استعلام اینماد | `enamad-inquiry` | `/api/v0/services/inquiry/enamad_inquiry` | `website` |
| احراز هویت | وب‌سرویس استعلام اعضای هیئت‌مدیره (API) | `company-inquiry-board-members` | `/api/v0/services/inquiry/company_inquiry/board_members` | `national_id` |
| احراز هویت | وب‌سرویس تاریخچه هیئت‌مدیره شرکت (API) | `company-inquiry-board-members-history` | `/api/v0/services/inquiry/company_inquiry/board_members/history` | `national_id` |
| استعلام بانکی | استعلام نام صاحب حساب با شماره کارت | `card-inquiry` | `/api/v0/services/inquiry/card_inquiry` | `card_number` |
| استعلام بانکی | تبدیل شماره حساب به شبا | `convert-account-number-to-iban` | `/api/v0/services/inquiry/account_to_iban` | `bank_account`، `bank_code` |
| استعلام بانکی | وب‌سرویس تطابق نام و شماره کارت (API) | `match-name-and-payment-card` | `/api/v0/services/inquiry/check_card_with_name` | `card_number`، `name` |
| استعلام بانکی | وب‌سرویس تطابق شبا و نام (API) | `match-iban-and-name` | `/api/v0/services/inquiry/check_iban_with_name` | `IBAN`، `name` |
| استعلام بانکی | تبدیل شماره کارت به شماره حساب | `convert-card-to-account-number` | `/api/v0/services/inquiry/card_to_account` | `card_number` |
| استعلام خدماتی | وب‌سرویس تبدیل نام فارسی به انگلیسی (API) | `convert-persian-name-to-english` | `/api/v0/services/inquiry/persian_to_finglish` | `persian_text` |
| احراز هویت | وب‌سرویس استعلام اطلاعات هویتی با کد ملی (API) | `id-inquiry` | `/api/v0/services/inquiry/national_identity_inquiry` | `national_code`، `birth_date`، `gender` |
| احراز هویت | وب‌سرویس احراز هویت ویدیویی (API زنده‌سنجی) | `liveness-check` | `/api/v0/services/biometric/session/liveness/` | — |
| استعلام بانکی | وب‌سرویس استعلام چک صیادی (API) | `check-sayad-inquiry` | `/api/v0/services/inquiry/check_sayad_inquiry` | `sayad_id` |
| استعلام بانکی | وب‌سرویس استعلام چک برگشتی (API) | `bounced-cheque-inquiry` | `/api/v0/services/inquiry/bounced_cheque` | `national_code`، `nationality_type` |
| استعلام خدماتی | وب‌سرویس OTP صوتی (API کد تأیید با تماس) | `voice-otp` | `/api/v0/services/inquiry/voice_otp` | — |
| استعلام بانکی | وب‌سرویس اعتبارسنجی بانکی (API) | `credit-inquiry` | `/api/v0/services/inquiry/credit_inquiry/verify_otp` | — |
| استعلام خدماتی | وب‌سرویس استعلام قبض آب (API) | `water-bill-inquiry` | `/api/v0/services/inquiry/bill/water` | — |
| استعلام خدماتی | وب‌سرویس استعلام قبض برق (API) | `electricity-bill-inquiry` | `/api/v0/services/inquiry/bill/electricity` | — |
| استعلام خدماتی | وب‌سرویس استعلام قبض رایتل (API) | `rightel-bill-inquiry` | `/api/v0/services/inquiry/bill/rightel` | — |
| استعلام خدماتی | وب‌سرویس استعلام قبض ایرانسل (API) | `irancell-bill-inquiry` | `/api/v0/services/inquiry/bill/irancell` | — |
| استعلام خدماتی | وب‌سرویس استعلام قبض همراه اول (API) | `mci-bill-inquiry` | `/api/v0/services/inquiry/bill/mci` | — |
| استعلام خدماتی | وب‌سرویس استعلام قبض تلفن ثابت (API) | `fixed-line-bill-inquiry` | `/api/v0/services/inquiry/bill/fixed_line` | — |
| استعلام خدماتی | وب‌سرویس استعلام قبض گاز (API) | `gas-bill-inquiry` | `/api/v0/services/inquiry/bill/gas` | — |
| استعلام بانکی | وب‌سرویس استعلام زنجیره انتقال چک صیادی (API) | `sayad-transfers-chain-inquiry` | `/api/v0/services/inquiry/check_sayad_inquiry/chain` | — |
| استعلام بانکی | وب‌سرویس استعلام وضعیت ثبت چک صیادی (API) | `cheque-submitted-inquiry` | `/api/v0/services/inquiry/check_sayad_inquiry/submitted` | — |

> پارامترهای ستاره‌دار اجباری‌اند. برای شکل دقیق پاسخ هر سرویس، همان
> `services/docs/` را ببینید.

---

## ۵) پیاده‌سازی بک‌اند (نمونهٔ مرجع با fetch)

```ts
const BASE = process.env.ZOHAL_BASE_URL ?? "https://service.zohal.io";
const TOKEN = process.env.ZOHAL_TOKEN ?? "";
const TIMEOUT_MS = Number(process.env.INQUIRY_TIMEOUT_MS ?? 30000);

export interface ZohalResult<T> {
  result: number;
  response_body: {
    data: T | null;
    message: string;
    error_code: string | null;
  };
}

export async function callZohal<T>(
  path: string,
  body: Record<string, unknown>,
  timeoutMs = TIMEOUT_MS,
): Promise<ZohalResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${TOKEN}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    return (await response.json()) as ZohalResult<T>;
  } catch {
    return {
      result: 0,
      response_body: {
        data: null,
        message: "خطای ارتباط با سرویس استعلام",
        error_code: "network",
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

// مثال: شاهکار
const res = await callZohal<{ matched: boolean }>(
  "/api/v0/services/inquiry/shahkar",
  { mobile: "09121001000", national_code: "0010007700" },
);
const ok = res.result === 1 && res.response_body.data?.matched === true;
```

نکته‌ها:

- نام فیلدها در زحل **snake_case** است (`national_code`، `card_number`).
- موفقیت را با `result === 1` بسنجید، نه فقط HTTP status.
- برای سرویس‌های سنگین `timeoutMs` بزرگ‌تر بدهید.

---

## ۶) مدیریت خطا

| نشانه | معنا | کار درست |
|---|---|---|
| `result: 1` | موفق | `response_body.data` را بخوان |
| HTTP `401` / `not_authenticated` | توکن نامعتبر/نبود هدر | لاگ کن، خطای عمومی بده |
| HTTP `400` / `required` | فیلد اجباری ناقص | پیام را به کاربر نشان بده |
| `result` غیر از ۱ | خطای منطقی | `message` را نمایش بده |
| timeout/شبکه | خطای گذرا | یک‌بار دوباره تلاش کن |

---

## ۷) امنیت

- توکن فقط **سمت سرور**؛ هرگز در باندل مرورگر.
- در لاگ‌ها توکن و داده‌های حساس را ماسک کنید.
- rate limit و احراز هویت روی مسیرهای کاربر؛ هر فراخوانی هزینه دارد.
- ورودی‌ها را قبل از ارسال اعتبارسنجی کنید.

---

## ۸) چک‌لیست استقرار

- [ ] `ZOHAL_TOKEN` معتبر در `.env` سرور.
- [ ] `ZOHAL_BASE_URL=https://service.zohal.io`.
- [ ] درخواست خالی، `400 required` می‌دهد (یعنی توکن درست است).
- [ ] فقط **یک** استعلام پولی برای صحت عملکرد انجام شده است.
- [ ] توکن در سمت کلاینت لو نرفته است.

---

## ۹) خطاهای رایج

| علامت | علت | راه‌حل |
|---|---|---|
| `404` روی مسیر | مسیر اشتباه | `/api/v0/services/inquiry/...` |
| `401 not_authenticated` | هدر توکن نیست | `Authorization: Bearer ...` |
| `400 required` | فیلد اجباری خالی | بدنهٔ کامل طبق جدول |
| `nationalCode` بی‌اثر | نام فیلد اشتباه | `national_code` بفرست |
| نتیجهٔ ناموفق با HTTP 200 | `result` غیر از ۱ | `result` را چک کن |
