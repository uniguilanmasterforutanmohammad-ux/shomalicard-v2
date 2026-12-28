# راهنمای رابط کاربری (UI Playbook) — سایت مرجع

این سند «سایت مرجع» رابط کاربری است: هر پروژهٔ جدید باید **ظاهر، توکن‌ها،
کامپوننت‌ها و الگوهای چیدمان** همین پروژه را تکرار کند. مکمل
`docs/stack-playbook.md` (معماری) و `docs/otp-auth-integration.md` (ورود) است.

> ⚠️ هیچ مقدار محرمانه‌ای اینجا نیست. این سند فقط طراحی و کد UI است.

---

## ۰) مرجع طراحی: وایب‌فارسی (اجباری)

**قبل از ساخت هر صفحه، کامپوننت، جدول، فرم، نمودار، انیمیشن یا هر المان
رابط، اول به وایب‌فارسی سر بزنید و همان قالب را مبنا بگیرید. ساخت هر المان
UI بدون مراجعه به این مرجع = کار ناتمام.**

- سایت و دمو: <https://vibefarsi.ir/>
- مستندات و کد کامپوننت‌ها: <https://vibefarsi.ir/docs>
- مخزن و قالب‌ها: <https://github.com/TronIsHere/vibefarsiui>
- (اختیاری، برای ایجنت) سرور MCP: <https://vibefarsi.ir/docs#mcp> —
  `codex mcp add vibefarsi --url https://vibefarsi.ir/mcp`

روش کار:

1. مورد مشابه را در سایت پیدا کنید (کامپوننت، بلاک، جدول، قالب صفحه).
2. همان قالب/کد را پیاده کنید؛ اگر کامپوننت رسمی وجود دارد، از صفر نسازید
   و سلیقه‌ای بازنویسی نکنید.
3. فقط اگر موردی نبود، با توکن‌های همین پروژه بسازید و استثنا را همین‌جا
   ثبت کنید.

قواعد RTL، فونت، اعداد، رنگ و توکن‌ها همان قواعد وایب‌فارسی است و در این
سند تکرار نمی‌شود. این سند فقط انتخاب‌های پروژه (تم، پوسته‌ها، چیدمان) و
استثناها را نگه می‌دارد؛ اگر تناقضی بود، وایب‌فارسی برنده است.

---

## ۱) اصول طراحی (غیرقابل‌مذاکره)

1. **فارسی و راست‌چین از روز اول:** `<html lang="fa" dir="rtl">`؛ هیچ صفحه‌ای
   LTR نیست و هیچ متن انگلیسی در UI کاربر دیده نمی‌شود (به‌جز نام برند/لوگو).
2. **مینیمال و آرام:** سطح‌های تخت، حاشیهٔ نازک `1px`، سایه فقط در موارد
   شناور (dropdown، تصویر روی کارت). بدون گرادیان تزئینی به‌جز هیرو.
3. **یک زبان بصری:** همهٔ رنگ‌ها از توکن‌ها (`bg-card`, `text-muted-foreground`,
   `border-border`, …) می‌آیند؛ **هیچ رنگ hex/hard-code در کامپوننت‌ها**.
4. **دو تم از روز اول:** روشن/تیره با کلاس `.dark` روی `<html>` و بدون فلش
   (script در `<head>`).
5. **موبایل‌اول:** هر صفحه در عرض ۳۶۰px بدون اسکرول افقی کار کند؛ جدول‌ها
   داخل `overflow-x-auto`.
6. **حالت‌های کامل:** هر لیست چهار حالت دارد: loading، empty، error، data.
   هیچ‌کدام جا نیفتد.
7. **اعداد فارسی:** هر عدد نمایشی از `fa()` رد شود؛ مبلغ با `formatToman()`.
8. **آیکون‌های عمومی فقط `lucide-react`**؛ `strokeWidth={1.5}` کنار متن عادی و
   `2` کنار medium/semibold (لوگو/برند `2`). آیکون شبکه‌های اجتماعی از
   `components/ui/social-icon.tsx` با رنگ برند (ایتا، بله، آپارات، تلگرام،
   واتس‌اپ، اینستاگرام، لینکدین، یوتیوب و وب‌سایت) نمایش داده می‌شوند و
   استثنای مجاز رنگ‌های برند هستند.

منبع الهام: قواعد [VibeFarsi](https://vibefarsi.ir) و زبان بصری LinkedIn/Indeed
با تم روشن‌تر و گردی بیشتر.

---

## ۲) توکن‌های طراحی

همه در `apps/web/src/app/globals.css` تعریف شده‌اند: متغیرهای CSS در `:root`
و `.dark`، سپس نگاشت به Tailwind با `@theme inline` (Tailwind v4).

### ۲-۱) رنگ‌ها

| توکن | روشن | تیره | کاربرد |
|---|---|---|---|
| `background` | `#fbfaf7` | `#050506` | پس‌زمینهٔ صفحه |
| `foreground` | `#1a1512` | `#f7f7f7` | متن اصلی |
| `card` | `#fbfaf7` | `#09090a` | سطح کارت/پنل |
| `muted` | `#f2f0ec` | `#101011` | سطح ثانویه، hover |
| `muted-foreground` | `#615953` | `#89898b` | متن کم‌رنگ |
| `border` | `#1a151224` | `#ffffff14` | همهٔ حاشیه‌ها |
| `brand` | `#c83122` | `#ffa640` | برند، لینک، تأکید |
| `brand-foreground` | `#fafafa` | `#2c1300` | متن روی brand |
| `primary` | `#1a1512` | `#f7f7f7` | دکمهٔ اصلی |
| `primary-foreground` | `#fbfaf7` | `#070707` | متن روی primary |
| `accent` | `#eeebe5` | `#161617` | چیپ/آیتم فعال/آیکون‌باکس |
| `accent-foreground` | `#1a1512` | `#f7f7f7` | متن روی accent |
| `destructive` | `#cc272e` | `#f14d4c` | خطا، حذف، بلاک |
| `success` | `#007e50` | `#2acc8a` | وضعیت فعال/موفق |
| `warning` | `#b97500` | `#fab72a` | در انتظار/هشدار |
| `mustard` | `#d9a520` | `#c9961a` | پس‌زمینهٔ کادر اشتراک‌گذاری |
| `mustard-foreground` | `#241a00` | `#1a1200` | متن/دکمه روی mustard |
| `ring` | `#6c6158` | `#9e9e9e` | فوکوس |

قاعدهٔ شدت رنگ وضعیت: پس‌زمینه `bg-<tone>/15` و متن `text-<tone>` (مثلاً
`bg-success/15 text-success`)؛ هرگز متن سفید روی رنگ وضعیت نگذارید.

### ۲-۲) گردی گوشه

`--radius: 14px` → `rounded-lg = 14px`، `rounded-xl = 18px`،
`rounded-2xl = 16px` (پیش‌فرض Tailwind، override نشده).

- کارت/پنل/مودال: `rounded-2xl`
- دکمه/اینپوت/آیتم ناوبری: `rounded-xl`
- آیکون‌باکس کوچک/چیپ: `rounded-lg`
- آواتار/بج: `rounded-full`

### ۲-۳) تایپوگرافی

- فونت: **Vazirmatn** با `next/font/google`، `subsets: ["arabic","latin"]`،
  `display: "swap"`، متغیر `--font-vazirmatn`.
- `body`: `line-height: 1.8`، `letter-spacing: 0`، `antialiased`.
- مقیاس واقعی:
  - H1 صفحهٔ داخلی: `text-2xl font-bold tracking-tight`
  - هیرو: `text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight`
  - عنوان بخش: `text-xl sm:text-2xl font-bold tracking-tight`
  - عنوان کارت: `text-base font-semibold tracking-tight`
  - متن بدنه: `text-sm`، متن کمکی: `text-xs text-muted-foreground`
  - عدد آماری: `text-2xl font-bold tracking-tight`
- سلسله‌مراتب با **وزن و رنگ** ساخته می‌شود، نه با فونت‌های مختلف.

### ۲-۴) فاصله و شبکه

- کانتینر: `mx-auto w-full max-w-7xl px-4 sm:px-6` (کامپوننت `Container`).
- فاصلهٔ عمودی بخش‌ها: `py-10 sm:py-14` (هیرو: `py-12 sm:py-16 lg:py-20`).
- شکاف گرید: `gap-4` (کارت‌ها)، `gap-6` (ستون‌های پنل).
- پدینگ کارت: `p-5`؛ پدینگ صفحهٔ auth: `p-6 sm:p-8`.
- هدر: ارتفاع ثابت `h-16`.

---

## ۳) پوسته‌ها (Shells)

سه پوستهٔ اصلی؛ هر صفحه دقیقاً یکی از این‌ها را استفاده می‌کند:

| پوسته | کامپوننت | برای |
|---|---|---|
| سایت عمومی | `SiteHeader` + `Container` + `SiteFooter` | `/`, `/businesses/*` |
| پنل | `PanelLayout` | `/dashboard`, `/business`, `/admin`, `/store` |
| احراز هویت | `AuthShell` | `/login` |

### ۳-۱) هدر سایت (`site-header.tsx`)

`sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur` با
`h-16`، لوگو (آیکون در `rounded-lg bg-primary p-1.5 text-primary-foreground`)،
ناوبری `md:flex`، `ThemeToggle`، آواتار/دکمهٔ ورود و منوی موبایل `md:hidden`.

### ۳-۲) پنل (`panel-layout.tsx`)

- هدر `sticky top-0 z-30` با آواتار + نام + نقش.
- بدنه: `lg:flex-row`؛ سایدبار `lg:w-60 lg:shrink-0` و `lg:sticky lg:top-24`.
- در موبایل ناوبری به نوار افقی اسکرول‌شو تبدیل می‌شود (`overflow-x-auto`).
- آیتم فعال: `bg-accent text-accent-foreground`؛ غیرفعال:
  `text-muted-foreground hover:bg-muted`.
- عنوان صفحه `text-2xl font-bold tracking-tight` + زیرعنوان `text-sm text-muted-foreground`.

### ۳-۳) احراز هویت (`auth-shell.tsx`)

وسط‌چین عمودی، کارت `w-full max-w-md rounded-2xl border bg-card p-6 sm:p-8`،
هدر ساده با لوگو + `ThemeToggle`.

---

## ۴) کامپوننت‌های پایه (`components/ui/*`)

همه با `cn()` از `@/lib/utils` (clsx + tailwind-merge) کلاس می‌گیرند و prop
`className` را merge می‌کنند. **هیچ کامپوننت UI بدون این الگو ننویسید.**

> 📌 هر فایل این پوشه باید نسخهٔ محلی همان کامپوننت در وایب‌فارسی باشد
> (بخش ۰). اگر API یا کلاس‌ها فرق دارد، مرجع سایت است و کد باید هم‌راستا
> شود — نه برعکس.

| فایل | API | نکته |
|---|---|---|
| `button.tsx` | `variant: primary\|secondary\|outline\|ghost\|danger`، `size: sm\|md\|lg`، `loading` | پیش‌فرض `type="button"`؛ ارتفاع `h-9/h-11/h-12`؛ `loading` اسکلت داخلی و غیرفعال‌سازی |
| `card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardContent` | `rounded-2xl border bg-card` |
| `input.tsx` | `Label`, `Input`, `Textarea`, `Select` | ارتفاع `h-11`، `rounded-xl`، فوکوس `ring-ring/40` |
| `badge.tsx` | `default\|brand\|success\|warning\|danger\|outline` | `rounded-full px-2.5 py-0.5 text-xs` |
| `avatar.tsx` | `name` | حروف اول نام؛ برای شماره، ۲ رقم آخر |
| `stat-card.tsx` | `label,value,hint,icon,tone` | آیکون در `rounded-xl p-2.5` |
| `section-heading.tsx` | `title,subtitle,actionHref,actionLabel` | لینک «همه» با `ArrowLeft` |
| `page-loader.tsx` | — | اسکلت چیدمان تمام‌صفحه |
| `image-upload.tsx` | `label,value,onChange` | باکس `border-dashed`، آپلود به `/uploads` با نوار پیشرفت |
| `carousel.tsx` | `children[], slideWidth, showDots, className` | اسلایدر RTL با scroll-snap؛ بدون استایل inline (سازگار CSP) |
| `progress.tsx` | `value, max, label, showValue, size` | نوار پیشرفت با SVG (`rect width`) و درصد فارسی؛ بدون استایل inline |
| `theme-toggle.tsx` | — | دکمهٔ `size-10 rounded-xl border` |
| `table.tsx` | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableFooter`, `TableCaption` | قالب `table` وایب‌فارسی؛ در `<lg` هر ردیف با `.responsive-table` به کارت تبدیل می‌شود (بدون اسکرول افقی) |

### ۴-۱) دستور پخت دکمه

```
inline-flex items-center justify-center gap-2 rounded-xl font-medium
transition-colors focus-visible:outline-none focus-visible:ring-2
focus-visible:ring-ring focus-visible:ring-offset-2
focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50
```

`primary` = `bg-primary text-primary-foreground hover:opacity-90` (بدون سایه).
در هر صفحه **یک** دکمهٔ primary اصلی؛ بقیه secondary/outline/ghost.

### ۴-۳) CSP و استایل‌ها

هدر CSP سایت nonce-based و دارای `'strict-dynamic'` است و `'unsafe-inline'`
ندارد؛ بنابراین در JSX **از `style={{…}}` و تگ `<style>` استفاده نکنید**.
برای مقادیر پویا (مثل درصد پیشرفت یا عرض اسلاید) از کلاس‌های ثابت Tailwind یا
ویژگی‌های SVG (مثل `width` روی `<rect>`) استفاده کنید. کامپوننت‌های
`carousel.tsx` و `progress.tsx` نسخهٔ محلی وایب‌فارسی هستند که به همین شکل
سازگار شده‌اند.

### ۴-۴) کادرهای کسب‌وکار

- **دکمهٔ مسیریابی:** `components/map/neshan-route-link.tsx` یک `<a>` خارجی
  با آیکون `Navigation` است؛ فقط وقتی `latitude`/`longitude` معتبر باشد رندر
  می‌شود و آدرس نشان را از `lib/neshan-route.ts` می‌گیرد.
- **بیولینک:** کادر هر لینک از `SocialSquareIcon` (آیکون مربعی رنگ برند) و
  `SOCIAL_BOX_TONES` (پس‌زمینهٔ ملایم همان برند) استفاده می‌کند؛ لوگو به لبهٔ
  راست چسبیده، گوشه‌های راست منطبق، لبهٔ چپ صاف، فاصلهٔ اندک و سپس پس‌زمینهٔ
  رنگی تا انتها.
- **کادر اشتراک‌گذاری:** `ShareCardBox` با `bg-mustard` و
  `text-mustard-foreground`؛ دکمه‌ها با `grid grid-cols-2 gap-2` کنار هم.
- **کارت ویزیت:** هیچ لینک شبکهٔ اجتماعی نمایش نمی‌دهد؛ فقط تماس، آدرس و
  مسیریابی.

### ۴-۲) دستور پخت اینپوت

```
h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm
placeholder:text-muted-foreground
focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40
```

هر فیلد `Label` دارد (`mb-1.5 block text-sm font-medium`). خطای فیلد زیر آن:
`mt-1 text-xs text-destructive`.

---

## ۵) الگوهای صفحه

### ۵-۱) گرید کارت

`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`

کارت قابل‌کلیک: `rounded-2xl border border-border bg-card transition-colors hover:border-brand/50`
(hover = تغییر حاشیه، نه سایه/جابه‌جایی).

### ۵-۲) حالت خالی

```tsx
<Card className="px-6 py-14 text-center">
  <p className="text-sm text-muted-foreground">هنوز محصولی ثبت نشده است.</p>
  <Link href="..." className="mt-4 inline-block"><Button>ثبت اولین محصول</Button></Link>
</Card>
```

در صفحات عمومی می‌توان از `border-dashed` بدون کارت استفاده کرد. متن خالی
همیشه «چه کاری انجام دهد» را هم می‌گوید.

### ۵-۳) خطا

بنر درون‌صفحه‌ای (نه `alert()` و نه toast برای خطای فرم):

```tsx
<p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
```

پیام از `ApiError.message` می‌آید (فارسی، از API). متن خطای خام upstream
هرگز نمایش داده نمی‌شود.

### ۵-۴) بارگذاری

برای لیست‌ها و عملیات دکمه‌ای از اسکلت استفاده کنید:
`<Skeleton className="h-4 w-40" />` (کامپوننت مشترک
`components/ui/skeleton.tsx` با `animate-pulse rounded-xl bg-muted`).
دکمه‌های `Button` در حالت `loading` اسکلت داخلی نشان می‌دهند. صفحهٔ کامل:
`PageLoader` که خودش اسکلت چیدمان را رندر می‌کند.

### ۵-۵) جدول

جدول‌ها **فقط** طبق قالب `table` و برای لیست کامل `data-table` در
<https://vibefarsi.ir/docs> ساخته می‌شوند؛ قبل از ساخت هر جدول همان صفحه را
ببینید و کد/کلاس‌ها را از آن بردارید. جدول دست‌ساز با استایل متفاوت مجاز
نیست.

فقط نکات این پروژه: مبالغ با `formatToman`، اعداد با `fa`، تاریخ با
`formatStoreDate` و داده‌ها از `lib/api.ts`.

### ۵-۶) فرم

- یک ستون در موبایل، `sm:grid-cols-2 gap-4` در دسکتاپ.
- دکمهٔ ذخیره در انتها، هنگام ارسال با پراپ `loading` اسکلت نشان می‌دهد.
- متن دکمه در حال ارسال: «در حال ذخیره…».
- ویزارد چندمرحله‌ای (مثل ساخت کسب‌وکار): تب/استپر بالای فرم + یک دکمهٔ
  «بعدی/قبلی»؛ داده بین مراحل در state نگه داشته می‌شود و در پایان یک درخواست.

### ۵-۷) آمار

`grid gap-4 sm:grid-cols-2 lg:grid-cols-4` از `StatCard` با `tone` متناسب
معنا (success=فعال، warning=در انتظار، danger=مسدود).

---

## ۶) تم تیره بدون فلش

در `layout.tsx` یک script درون `<head>` قبل از رندر، کلاس `dark` را از
`localStorage.theme` یا `prefers-color-scheme` می‌گذارد و
`suppressHydrationWarning` روی `<html>` هست. `ThemeProvider`
(`lib/theme.tsx`) فقط toggle و persist می‌کند.

```html
(function(){try{var t=localStorage.getItem('theme');
var d=window.matchMedia('(prefers-color-scheme: dark)').matches;
if(t==='dark'||(!t&&d)){document.documentElement.classList.add('dark');}}catch(e){}})();
```

هیچ کامپوننتی رنگ تیره/روشن جدا ندارد؛ فقط توکن‌ها عوض می‌شوند.

---

## ۷) دسترس‌پذیری (حداقل‌ها)

- هر دکمهٔ فقط-آیکون `aria-label` دارد (مثلاً «خروج»، «حالت تیره»).
- هدف لمسی حداقل **۴۴×۴۴px** (طبق وایب‌فارسی)؛ `size-9`/`size-10` برای
  دکمه‌های آیکونی کافی نیست و باید به `size-11` (۴۴px) برسد.
- فوکوس همیشه دیده شود: `:focus-visible` سراسری با `outline: 2px solid var(--ring)`.
- تصویر دکوراتیو `alt=""`؛ تصویر محتوایی `alt` معنادار.
- کنتراست متن کم‌رنگ روی `card` حداقل ۴.۵:۱ (توکن‌ها همین‌طور انتخاب شده‌اند).
- وضعیت فقط با رنگ بیان نشود؛ `Badge` متن وضعیت هم دارد.

---

## ۸) قواعد RTL و اعداد

- از `text-start`/`text-end` و `gap` استفاده کنید، نه `text-left`/`ml-*`.
  (کد فعلی تقریباً همه‌جا همین را رعایت می‌کند.)
- آیکون جهت‌دار (فلش «بعدی») در RTL باید به چپ اشاره کند: `ArrowLeft`.
- `fa(1234)` → «۱۲۳۴»؛ `formatToman(250000)` → «۲۵۰٬۰۰۰ تومان».
- تاریخ‌ها با `toLocaleDateString("fa-IR", { year:"numeric", month:"2-digit", day:"2-digit" })`
  (الگوی `formatStoreDate` در `lib/store.ts`)؛ هرگز تاریخ ISO خام در UI.
- شماره موبایل نمایشی با `normalizeIranMobile` یکدست می‌شود.

---

## ۹) محتوا و لحن

- لحن: کوتاه، محترمانه، بدون تعارف اضافه («لطفاً» فقط جایی که لازم است).
- دکمه‌ها فعل امری: «ذخیره تغییرات»، «ثبت محصول»، «تأیید و انتشار».
- خطاها راه‌حل‌محور: «شماره موبایل معتبر نیست (مثال: 09123456789)».
- هیچ متن placeholder انگلیسی یا lorem ipsum.
- برچسب‌های وضعیت یکدست: `ACTIVE=فعال`، `PENDING=در انتظار`،
  `SUSPENDED=مسدود`، `REJECTED=ردشده`.

---

## ۱۰) ساختار فایل‌ها

```
apps/web/src/
  app/                 # مسیرها؛ هر پوشه = یک بخش
  components/
    ui/                # پایه و بی‌دامنه (button, card, input, badge, ...)
    layout/            # header, footer, container, panel-layout, panel-nav
    auth/              # auth-shell, otp-auth
    home/              # hero-search, category-grid, business-card
    <feature>/         # کامپوننت‌های دامنه‌ای (admin, store, business, forms)
  lib/                 # api.ts, utils.ts, theme.tsx, use-session.ts, phone.ts
```

قاعده: `components/ui` هیچ import دامنه‌ای ندارد؛ کامپوننت دامنه‌ای می‌تواند
از `ui` استفاده کند، نه برعکس. صفحه (`app/**/page.tsx`) فقط ترکیب می‌کند.

---

## ۱۱) چک‌لیست پروژهٔ جدید

1. `globals.css` را با توکن‌های بخش ۲ عیناً بگذارید (هر دو تم).
2. Vazirmatn + `lang="fa" dir="rtl"` + script تم در `layout.tsx`.
3. `lib/utils.ts` با `cn`, `fa`, `formatToman`.
4. `components/ui/*` را از همین مخزن بردارید (button, card, input, badge,
   avatar, stat-card, section-heading, page-loader, image-upload, theme-toggle).
5. پوسته‌ها: `Container`, `SiteHeader/Footer`, `PanelLayout`, `AuthShell`.
6. `lib/api.ts` واحد (CSRF + refresh + envelope) طبق `docs/stack-playbook.md`.
7. برای هر لیست، چهار حالت loading/empty/error/data را پیاده کنید.
8. در عرض ۳۶۰px تست کنید؛ هیچ اسکرول افقی صفحه نباشد.
9. حالت تیره را چک کنید؛ هیچ رنگ hard-code نمانده باشد.
10. اعداد و مبالغ را با `fa`/`formatToman` ببینید و تاریخ‌ها را شمسی کنید.

---

## ۱۲) خطاهای رایج UI

| نشانه | علت | راه‌حل |
|---|---|---|
| فلش سفید در بارگذاری تیره | script تم در `<head>` نیست | اسکریپت inline + `suppressHydrationWarning` |
| رنگ در تم تیره غلط است | hex مستقیم در کامپوننت | از توکن (`bg-card`, `text-muted-foreground`) استفاده کن |
| اسکرول افقی در موبایل | عرض ثابت/جدول بدون wrapper | `overflow-x-auto` + `min-w-0` روی ستون flex |
| متن انگلیسی در UI | پیام خام API/کتابخانه | پیام فارسی در API یا map در سرویس |
| عدد لاتین در UI | `String(value)` مستقیم | `fa()` / `formatToman()` |
| دکمه‌های رنگی زیاد | چند primary در یک صفحه | یک primary، بقیه secondary/outline |
| فوکوس نامرئی | حذف outline بدون جایگزین | `focus-visible:ring-2 ring-ring` |
| آیکون‌های ناهمگون | مخلوط کردن آیکون‌ست‌ها | فقط `lucide-react`، `strokeWidth={1.75}` |

---

## ۱۳) نگهداری این سند

- هر کامپوننت پایهٔ جدید در `components/ui` → یک ردیف در جدول بخش ۴.
- هر توکن/رنگ/گردی/فونت جدید → بخش ۲.
- هر الگوی چیدمان جدید (پوسته، جدول، ویزارد) → بخش ۵.
- تغییر در پوسته‌ها یا توکن‌ها باید هم‌زمان در `docs/stack-playbook.md`
  (بخش فرانت‌اند) هم منعکس شود.

---

## ۱۴) انطباق فعلی کد با وایب‌فارسی (بدهی فنی)

این جدول وضعیت **واقعی** کد امروز است، نه هدف. هر ردیف تا اصلاح نشود،
«انحراف از مرجع» محسوب می‌شود و باید در تغییرات بعدی بسته شود.

| مورد | وضعیت فعلی | طبق وایب‌فارسی | اقدام |
|---|---|---|---|
| `strokeWidth` آیکون‌ها | `1.75` در ۳۳ جا (و `1.4`/`1.6`) | `1.5` عادی، `2` medium | یکدست‌سازی سراسری |
| `tracking-tight` روی تیترها | ۷ مورد + ۱ `tracking-widest` | `letter-spacing: 0`، هیچ `tracking-*` | حذف |
| هدف لمسی دکمه‌های آیکونی | `size-8`/`size-9` (۱۱ مورد) | ≥ ۴۴px | ارتقا به `size-11` |
| لودینگ لیست‌ها | `animate-spin` (۴۷ مورد) | `skeleton` هم‌شکل محتوا | جایگزینی تدریجی |
| کلاس فیزیکی | `left-2` در `image-upload` | `start-2` | اصلاح |
| جدول‌ها | صفحهٔ `/admin/approvals` از `components/ui/table` استفاده می‌کند؛ بقیهٔ جدول‌ها هنوز دست‌ساز با `px-4 py-3` و `bg-muted/50` هستند | API `table`/`data-table` | مهاجرت تدریجی بقیهٔ جدول‌ها به `components/ui/table` |
| فیلد موبایل/OTP | `Input` عمومی با `dir` دستی | `phone-input` / `otp-field` رسمی | استفاده از کامپوننت رجیستری |

### بررسی سریع انحراف (قبل از تحویل)

```bash
cd apps/web
grep -rn "tracking-\|strokeWidth={1\.75}\|space-x-" src || true
grep -rnE "\b(ml|mr|pl|pr|left|right)-[0-9]" src || true
grep -rnE "\[[0-9]+px\]|#[0-9a-fA-F]{3,6}" src || true
grep -rn "text-left\|text-right" src || true
```

خروجی خالی = انطباق. هر مورد جدید باید یا اصلاح شود یا با دلیل در همین
بخش ثبت شود.

---

## ۱۵) ریسپانسیو موبایل/تبلت

قواعد کامل نقاط شکست، ناوبری پنل در موبایل، چت، جدول‌ها، دراپ‌داون‌ها و
چک‌لیست عرض‌های ۳۶۰/۷۶۸/۱۰۲۴/۱۴۴۰ در `docs/responsive-ui.md` آمده است.
هر تغییر در الگوهای چیدمان پاسخ‌گو باید همان سند را هم به‌روز کند.
