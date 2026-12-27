# راهنمای جامع پلتفرم نشان (Neshan) — برای استفادهٔ مجدد

سند مرجع برای هر بخشی از شمالی‌کارت که از سرویس‌های نقشه/مکانی نشان استفاده
می‌کند، و راهنمای قابل‌کپی برای پروژه‌های دیگر. مرجع رسمی:
<https://li.neshan.org/docs/> (فهرست کامل در
<https://li.neshan.org/sitemap.xml>).

> نگهداری: هر تغییر در یکپارچه‌سازی نشان (کلیدها، سرویس‌ها، کامپوننت‌ها) باید
> همین سند و `docs/NESHAN.md` را به‌روز کند.

---

## ۱) حساب و کلیدها

1. ثبت‌نام در پنل توسعه‌دهندگان: <https://platform.neshan.org/>.
2. ساخت یک **Application** از نوع **Web** → دریافت **Web Map key**
   (پیشوند `web.`) → `NEXT_PUBLIC_NESHAN_MAP_KEY`.
3. ساخت کلید **سرویس‌های وب** (API key) → `NESHAN_API_KEY` (سمت سرور).

نکات امنیتی کلیدها:

- کلید Web Map در باندل مرورگر دیده می‌شود؛ باید **Referrer/دامنه** آن را محدود
  کنید (تنظیمات Application در پنل نشان).
- کلید سرویس‌های وب **هرگز** نباید به مرورگر برود. در شمالی‌کارت فقط API با آن
  تماس می‌گیرد (`apps/api/src/modules/neshan/`).
- یک Application/کلید جدا برای محیط تست و پروداکشن بسازید تا سهمیهٔ هم‌دیگر را
  مصرف نکنند.

متغیرهای محیطی (`.env`):

```env
NESHAN_API_KEY=service_xxx      # سرور: Reverse Geocoding و سایر سرویس‌ها
NESHAN_BASE_URL=https://api.neshan.org
NESHAN_TIMEOUT_MS=8000
NEXT_PUBLIC_NESHAN_MAP_KEY=web.xxx   # مرورگر: Web Map (باید در build باشد)
```

> `NEXT_PUBLIC_*` در Next.js در زمان **build** داخل باندل نوشته می‌شود؛ برای
> Docker حتماً از `--build-arg` استفاده کنید (نگاه کنید به `apps/web/Dockerfile`
> و `scripts/deploy.sh`).

---

## ۲) نقشهٔ وب (Web Map SDK)

نشان سه SDK وب دارد؛ شمالی‌کارت از **Leaflet** استفاده می‌کند چون سبک است و
الگوی `L.Map` آشنا دارد.

| SDK | وضعیت | مسیر مستندات |
| --- | --- | --- |
| Leaflet SDK | ✅ استفاده‌شده | <https://li.neshan.org/docs/sdk/web/leaflet/neshan-leaflet-sdk/> |
| MapLibre GL | جایگزین وکتوری | <https://li.neshan.org/docs/sdk/web/maplibre/> |
| OpenLayers | جایگزین | <https://li.neshan.org/docs/sdk/web/openlayers/> |

### بارگذاری SDK (Leaflet)

```html
<link rel="stylesheet"
  href="https://static.neshan.org/sdk/leaflet/v1.9.4/neshan-sdk/v1.0.8/index.css" />
<script
  src="https://static.neshan.org/sdk/leaflet/v1.9.4/neshan-sdk/v1.0.8/index.js"></script>
```

```js
const map = new L.Map("map", {
  key: "web.xxxxxxxx",        // کلید Web Map
  maptype: "dreamy",          // یا "standard-night"
  center: [37.2808, 49.5832],
  zoom: 13,
});
map.setMapType("standard-night"); // تغییر استایل در زمان اجرا
```

استایل‌های مستندشده: `dreamy` (روشن) و `standard-night` (تیره). `setMapType`
همچنین یک آدرس سرور کاشی دلخواه (مثلاً OpenStreetMap) را می‌پذیرد. نشان می‌گوید
شش استایل پیش‌فرض دارد؛ بقیهٔ نام‌ها در صفحهٔ «تغییر استایل نقشه» مستند نشده‌اند.
در شمالی‌کارت با تغییر تم سایت، `setMapType` صدا زده می‌شود.

### پیاده‌سازی ما (قابل کپی)

- `apps/web/src/components/map/neshan-loader.ts` — بارگذاری تنبل (lazy) CSS/JS،
  تشخیص کلید، انتخاب استایل روشن/تیره بر اساس کلاس `dark`.
- `apps/web/src/components/map/neshan-map.tsx` — کامپوننت نقشه: نشانگرها،
  نشانگر انتخابی قابل‌کشیدن، `fitBounds` خودکار، `MutationObserver` برای هم‌گام
  شدن با تم، placeholder وقتی کلید تنظیم نشده.
- `apps/web/src/components/map/location-picker.tsx` — انتخاب موقعیت با کلیک روی
  نقشه + «موقعیت من» (Geolocation API) + ورودی دستی + Reverse Geocoding.

نکات مهم پیاده‌سازی:

- همیشه `Z-index` نقشه را پایین نگه دارید (`.leaflet-container { z-index: 0 }`)
  تا روی هدر چسبان سایت نیفتد.
- پیش از ناپدیدشدن مخفی/نمایان‌شدن ظرف نقشه، `map.invalidateSize()` را صدا بزنید
  (ما با `ResizeObserver` انجام می‌دهیم).
- `maptype` را با کلید `key` در همان سازنده پاس دهید؛ SDK خودش لایهٔ کاشی را
  می‌سازد.

---

## ۳) سرویس‌های وب (Web Services)

همه در `https://api.neshan.org` با هدر `Api-Key: <NESHAN_API_KEY>`. فهرست کامل
سرویس‌هایی که نشان ارائه می‌دهد:

| سرویس | کاربرد | نقطهٔ پایانی (نمونه) |
| --- | --- | --- |
| Reverse Geocoding | تبدیل مختصات به آدرس | `GET /v5/reverse?lat=&lng=` ✅ استفاده‌شده |
| Geocoding | تبدیل آدرس به مختصات | `GET /v6/geocoding?address=` ✅ استفاده‌شده |
| Search | جست‌وجوی مکان/کسب‌وکار | `GET /v1/search?term=` |
| Nearby | اماکن نزدیک یک نقطه | `GET /v1/nearby?lat=&lng=` |
| POI Details | جزئیات یک مکان | `GET /v5/place?place_id=` |
| Routing / Direction | مسیر ماشین، پیاده، دوچرخه | `GET /v4/direction` · `/v4/direction/no-traffic` |
| Predictive Routing | مسیر پیش‌بین با ترافیک تاریخی | `/v4/direction/predictive` |
| Distance Matrix | ماتریس فاصله/زمان چند مبدأ-مقصد | `/v1/distance-matrix` |
| TSP | بهینه‌سازی ترتیب بازدید چند نقطه | `POST /v1/tsp` |
| Isochrone | محدودهٔ دسترسی در زمان معین | `/v1/isochrone` |
| VRP | مسیریابی ناوگان (چند خودرو) | `POST /v1/vrp` |
| Map Matching | تطبیق مسیر GPS با شبکهٔ راه | `POST /v1/map-matching` |
| Region | اطلاعات استان/شهر/محله | `GET /v1/region` |
| Static Map | تصویر ثابت نقشه | `GET /v1/static` (+ نسخهٔ Arc) |
| MCP Server | ابزار ایجنت/LLM روی سرویس‌های نشان | <https://li.neshan.org/docs/mcp/> |

پاسخ `v5/reverse` شامل: `formatted_address`, `route_name`, `neighbourhood`,
`city`, `state`, `municipality_zone`, `in_traffic_zone`, `in_odd_even_zone`,
`village`, `county`, `district`.

### کدهای خطا

`400` پارامتر نامعتبر · `470` محدودیت سهمیه · `480` کلید نامعتبر/غیرفعال ·
`481`/`482`/`483`/`484`/`485` خطاهای اعتبارسنجی سرویس · `500` خطای سرور.
در سرور این‌ها را به پیام فارسی کاربرپسند تبدیل می‌کنیم (نگاه کنید به
`neshan.service.ts`).

### پیاده‌سازی ما

- `apps/api/src/modules/neshan/neshan.service.ts` — پروکسی سرور برای Reverse
  Geocoding و Geocoding با `fetch` + `AbortController` و مهلت
  `NESHAN_TIMEOUT_MS`؛ نتیجهٔ Geocoding (نام شهر ← مختصات) در حافظه کش می‌شود
  تا سهمیهٔ نشان هدر نرود.
- `apps/api/src/modules/neshan/neshan.controller.ts` — `GET /geo/status`
  (عمومی)، `GET /geo/reverse` و `GET /geo/geocode?address=` (نیازمند ورود).
- افزودن سرویس جدید: یک متد در سرویس با همان الگو (`fetch`، هدر `Api-Key`،
  مهلت، نگاشت خطا) بسازید و نقطهٔ پایانی را در کنترلر اضافه کنید تا کلید سرور
  هرگز به مرورگر نرسد.

---

## ۴) کاربردها در شمالی‌کارت

1. **ثبت موقعیت کسب‌وکار** — در گام «کارت ویزیت» ویزارد ساخت کسب‌وکار، کاربر
   موقعیت را روی نقشه انتخاب می‌کند؛ Reverse Geocoding فیلد آدرس را خودکار
   جایگزین می‌کند. نقشه با تغییر شهرِ انتخاب‌شده در گام «کسب‌وکار» روی مرکز همان
   شهر (`GET /geo/geocode`) قرار می‌گیرد؛ برای «درخواست افزودن شهر» پیش‌فرض
   تنکابن است. `latitude`/`longitude` روی مدل `Business` ذخیره می‌شود.
2. **صفحهٔ نقشهٔ کسب‌وکارها** — `/businesses/map`؛ فهرست فعال
   (`GET /businesses/map`) را روی نقشه با فیلتر شهر/دسته‌بندی/نام نشان می‌دهد.
3. **(آمادهٔ توسعه) مسافت ارسال** — برای رهیاب می‌توان از Direction API نشان
   استفاده کرد؛ سرویس سرور از قبل برای افزودن این متد آماده است.

---

## ۵) چک‌لیست استفادهٔ مجدد در پروژهٔ دیگر

- [ ] ساخت Application از نوع Web + محدودکردن Referrer.
- [ ] ست‌کردن `NEXT_PUBLIC_NESHAN_MAP_KEY` به‌عنوان **build arg**.
- [ ] ساخت کلید سرویس‌های وب و نگه‌داری آن فقط سمت سرور (`NESHAN_API_KEY`).
- [ ] کپی `neshan-loader.ts` / `neshan-map.tsx` (بدون وابستگی به دامنه).
- [ ] پایین‌آوردن `z-index` نقشه و افزودن `invalidateSize` روی تغییر اندازه.
- [ ] نگاشت خطاهای ۴۷x/۴۸x نشان به پیام فارسی.
- [ ] پروکسی‌کردن سرویس‌های وب از سرور (کلید در مرورگر نه).
- [ ] بررسی سهمیه/طرح (رایگان یا پولی) بر اساس حجم پیش‌بینی‌شده.

## ۶) منابع

- مستندات: <https://li.neshan.org/docs/>
- پنل توسعه‌دهندگان: <https://platform.neshan.org/>
- Leaflet SDK: <https://li.neshan.org/docs/sdk/web/leaflet/neshan-leaflet-sdk/>
- مدل آزمایشی رایگان استارتاپ‌ها: <https://li.neshan.org/blog/free-map-service-for-startups/>
