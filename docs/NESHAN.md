# راه‌اندازی نقشهٔ نشان — راهنمای عملیاتی

خلاصهٔ راه‌اندازی برای شمالی‌کارت. راهنمای جامع سرویس‌ها و استفادهٔ مجدد در
`docs/neshan-platform-guide.md` است.

نشان دو کلید دارد که در دو جای متفاوت استفاده می‌شوند:

1. **Web Map key** (`web.…`) — در مرورگر برای نمایش نقشه
   (`NEXT_PUBLIC_NESHAN_MAP_KEY`).
2. **API key** (`service_…`) — فقط سمت سرور برای سرویس‌های وب مثل
   Reverse Geocoding و Geocoding (`NESHAN_API_KEY`).

## ۱. دریافت کلیدها

1. وارد [پنل توسعه‌دهندگان نشان](https://platform.neshan.org/) شوید.
2. یک Application از نوع **Web** بسازید و کلید **Web Map** را بردارید.
3. یک کلید **Web Service** برای سرور بسازید.
4. دامنهٔ `shomalicard.ir` را به‌عنوان Referrer مجاز کلید وب تنظیم کنید.

## ۲. متغیرهای محیطی

```env
# سرور (API) — کلید سرویس‌های وب
NESHAN_API_KEY=service_xxxxxxxx
NESHAN_BASE_URL=https://api.neshan.org
NESHAN_TIMEOUT_MS=8000

# مرورگر (Web) — کلید Web Map، باید در زمان build موجود باشد
NEXT_PUBLIC_NESHAN_MAP_KEY=web_xxxxxxxx
```

> در Docker، `NEXT_PUBLIC_NESHAN_MAP_KEY` یک **build arg** است
> (`apps/web/Dockerfile`). `scripts/deploy.sh` آن را از محیط می‌خواند. اگر کلید را
> بعد از build عوض کنید باید ایمیج Web دوباره ساخته شود.

## ۳. رفتار بدون کلید

- بدون `NEXT_PUBLIC_NESHAN_MAP_KEY`، `NeshanMap` به‌جای خطا یک placeholder
  نمایش می‌دهد و انتخاب موقعیت با ورودی‌های دستی/ژئولوکیشن همچنان کار می‌کند.
- بدون `NESHAN_API_KEY`، `GET /geo/reverse` خطای «سرویس نقشهٔ نشان تنظیم نشده
  است» برمی‌گرداند و تکمیل خودکار آدرس انجام نمی‌شود؛ `GET /geo/geocode` هم
  خطا می‌دهد و نقشهٔ ویزارد به مرکز پیش‌فرض (رشت) برمی‌گردد. بقیهٔ سایت بدون
  مشکل کار می‌کند.
- `GET /geo/status` وضعیت فعال‌بودن سرویس را برمی‌گرداند: `{ enabled: boolean }`.

## ۴. اجزای کد

- `apps/api/src/modules/neshan/neshan.service.ts` — پروکسی Reverse Geocoding و
  Geocoding (هدر `Api-Key`، `AbortController`، نگاشت خطا به فارسی، کش حافظه‌ای
  برای Geocoding).
- `apps/api/src/modules/neshan/neshan.controller.ts` — `GET /geo/status`
  (عمومی)، `GET /geo/reverse?lat=&lng=` و `GET /geo/geocode?address=`
  (نیازمند ورود).
- `apps/web/src/components/map/neshan-loader.ts` — بارگذاری تنبل SDK.
- `apps/web/src/components/map/neshan-map.tsx` — کامپوننت نقشه.
- `apps/web/src/components/map/location-picker.tsx` — انتخاب موقعیت + آدرس
  خودکار + مرکز نقشه بر اساس شهر انتخاب‌شده.
- صفحهٔ عمومی نقشه: `apps/web/src/app/businesses/map/page.tsx`.

## ۵. چه چیزی از شما لازم است؟

- [ ] کلید Web Map → `NEXT_PUBLIC_NESHAN_MAP_KEY` (build arg در Docker)
- [ ] کلید Web Service → `NESHAN_API_KEY` (env سرور)
- [ ] محدودکردن Referrer کلید وب به دامنهٔ سایت
- [ ] بررسی سهمیه/طرح بر اساس حجم پیش‌بینی‌شده

## ۶. مسیریابی وب (deep link)

- دکمهٔ «مسیریابی» در صفحهٔ نقشهٔ کسب‌وکارها، پنل جزئیات کسب‌وکار، کارت
  ویزیت و بیولینک نمایش داده می‌شود (فقط وقتی `latitude`/`longitude` معتبر
  باشد).
- آدرس از `apps/web/src/lib/neshan-route.ts` ساخته می‌شود و مقصد را بدون
  مبدأ به نشان می‌دهد تا موقعیت فعلی کاربر را خودش بگیرد:

  ```
  https://neshan.org/maps/routing/car/destination/{lat},{lng}
  ```

  ترتیب مختصات `LAT,LNG` است (مطابق مسیریاب وب نشان؛ `toFixed(6)`).
- کامپوننت `apps/web/src/components/map/neshan-route-link.tsx` یک لینک
  `<a target="_blank" rel="noopener noreferrer">` با آیکون `Navigation` است و
  QR یا مسیریابی اختصاصی نمی‌سازد.
