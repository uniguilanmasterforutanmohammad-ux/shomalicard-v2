# شمالی‌کارت (Shomalicard v2)

پلتفرم «بانک مشاغل + مدیریت کسب‌وکار». سه نوع پنل دارد:

- **ادمین پلتفرم** — `/admin`
- **کاربر نهایی** — `/dashboard`
- **کسب‌وکار** — `/business/[id]`

مستندات معماری و قراردادها در `docs/` است (`stack-playbook.md`،
`otp-auth-integration.md`، `ui-playbook.md`، `auth-security.md`).

## ساختار

```
apps/api/   # NestJS + Prisma + Redis (پورت توسعه ۴۱۰۰)
apps/web/   # Next.js App Router (پورت توسعه ۳۱۰۰)
infra/      # کانفیگ Nginx
docs/       # راهنماهای as-built و playbookها
```

## راه‌اندازی توسعه

```bash
cp .env.example .env        # سپس مقادیر را تنظیم کنید
npm install
docker compose up -d postgres redis minio minio-init
npm run db:generate
cd apps/api && npx prisma db push && npx ts-node prisma/seed.ts && cd ../..
npm run dev                 # api روی ۴۱۰۰ و web روی ۳۱۰۰
```

- وب: <http://localhost:3100> — API: <http://localhost:4100/api/health>
- دادهٔ مرجع (شهرها، دسته‌بندی‌ها، کاربر ادمین) با `seed.ts` ساخته می‌شود.

## جریان پیاده‌شده

1. **ثبت‌نام/ورود** با موبایل یا ایمیل و کد یکبارمصرف (`/login`).
   در `OTP_DEV_MODE=true` کد در پاسخ `devCode` برمی‌گردد و پیامکی ارسال نمی‌شود.
2. **ساخت کسب‌وکار** از دکمهٔ «ساخت کسب‌وکار» → ویزارد سه‌مرحله‌ای (`/business/new`).
3. پس از ثبت، کاربر مستقیم به **پنل همان کسب‌وکار** (`/business/[id]`) هدایت
   می‌شود. کسب‌وکار تازه با وضعیت `PENDING` ثبت و پس از تأیید ادمین در سایت
   نمایش داده می‌شود.
4. **بسته‌های مدیریت کسب‌وکار** از `/business/[id]/packages` فعال می‌شوند.
   نخستین بسته «مدیریت شهریه» است: شهریه‌پردازان با **کد ملی** ثبت می‌شوند،
   پرداخت‌های ماهانه ثبت می‌شود و کارت بانکی برای واریز تعریف می‌شود.
   لینک عضویت عمومی `/businesses/[slug]/join` کاربر را به لیست اعضای
   کسب‌وکار اضافه می‌کند و پس از آن کسب‌وکار در `/my/businesses` کاربر
   با سوابق و تراکنش‌ها نمایش داده می‌شود.

> دادهٔ تستی فقط موقتی است: پس از آزمایش حذف می‌شود. `OTP_DEV_MODE` در
> پروداکشن باید `false` باشد.

## دستورات

```bash
npm run dev        # api + web
npm run build      # بیلد هر دو
npm run lint       # eslint (max-warnings=0)
npm test           # jest (API)
npm run db:migrate # prisma migrate dev
```

## استقرار

هدف استقرار: `https://shomalicard.ir/` روی پورت `8092` با
`docker-compose.prod.yml` و Nginx (`infra/nginx/nginx.conf`).

```bash
scripts/deploy.sh              # build + انتقال لایه‌ای + up + health
scripts/deploy.sh --no-build   # فقط انتقال ایمیج‌های موجود
scripts/deploy.sh --rollback   # بازگشت به نسخهٔ قبلی
scripts/deploy.sh --gc         # پاک‌سازی دیسک و رجیستری
```

استقرار از یک رجیستری خصوصی روی سرور (`127.0.0.1:5000`) استفاده می‌کند، پس
فقط لایه‌های تغییرکرده منتقل می‌شوند. جزئیات در `docs/deployment-playbook.md`.
