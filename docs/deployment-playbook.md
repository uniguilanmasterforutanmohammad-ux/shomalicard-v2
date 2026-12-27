# راهنمای استقرار روی سرور (Deployment Playbook)

این سند قواعد و مراحل استقرار این پروژه روی سرور مشترک را برای **ایجنت**
می‌نویسد. مکمل `docs/stack-playbook.md` (بخش ۹) است: آن سند الگوی عمومی
استقرار است، این سند **وضعیت واقعی همین سرور** و قواعد ایمنی آن.

> ⚠️ هیچ مقدار محرمانه‌ای اینجا نیست. مقادیر فقط در `.env` سرور هستند.

---

## ۱) قواعد سخت (قبل از هر دستور بخوانید)

سرور **مشترک** است و چند پروژه روی آن اجرا می‌شود. نقض هر مورد می‌تواند
سرویس دیگران را بخواباند:

- فقط روی پروژهٔ خودمان کار کنید: compose project `shomalicard-v2` و مسیر
  `/var/www/v2.shomalicard.ir`.
- **به این‌ها دست نزنید:** `rahyab-*` (پوشهٔ `/opt/rahyab`، فقط‌خواندنی)،
  `classroom-*` / `main.shomalicard.ir`، `alooshomal.ir`، `city-electric`،
  `taranom-downloads`.
- `docker system prune -a`، `docker volume prune`، حذف volumeها و
  `docker compose down -v` ممنوع. دادهٔ Postgres/MinIO در volume است.
- پورت‌های `80/443` مال `shomalicard-nginx` است. پروژهٔ دیگر نباید روی آن‌ها
  bind شود (بقیه روی `8090/8091/8099` هستند).
- Nginx سراسری، گواهی‌های `/etc/letsencrypt` و کانفیگ پروژه‌های دیگر را
  تغییر ندهید؛ فقط `infra/nginx/` همین پروژه.
- `.env` سرور را در گیت، لاگ یا چت چاپ نکنید. قبل از هر تغییر از آن backup
  بگیرید (`cp .env .env.bak-$(date +%s)`).
- اگر دستوری «پاکسازی کامل» می‌خواهد، دامنه را محدود کنید به
  `docker compose -f docker-compose.prod.yml down` همین پروژه (بدون `-v`).

---

## ۲) توپولوژی واقعی

| مورد | مقدار |
|---|---|
| سرور | `root@95.38.186.227` (Ubuntu، ۱ vCPU، ۳GB RAM، دیسک ۲۸GB) |
| مسیر اپ | `/var/www/shomalicard.ir` (مالک فایل‌ها: `deployer`) |
| دامنه | `shomalicard.ir` + `www` پشت CDN ابرآروان |
| compose | `docker-compose.prod.yml`، project name: `shomalicard` |
| کانتینرها | `shomalicard-{nginx,web,api,postgres,redis,minio,netdata}-1` |
| پورت عمومی | `80`, `443` (و `8080` برای تست) فقط از nginx |
| داخلی | api:4000، web:3000، postgres:5432، redis:6379، minio:9000/9001، netdata:19999 |
| گواهی | Let's Encrypt در `/etc/letsencrypt/live/shomalicard.ir/` + تایمر `certbot.timer` |
| ACME webroot | `/var/www/alooshomal.ir/deploy/nginx/certbot/www` (mount فقط‌خواندنی) |
| مانیتورینگ | `https://shomalicard.ir/netdata/` با Basic Auth |
| رهیاب | `https://delivery.shomalicard.ir` روی همان سرور (`/opt/rahyab`) — فقط‌خواندنی |

مسیرها روی سرور:

```
/var/www/shomalicard.ir/
  .env                     # root:root 600 — فقط روی سرور
  docker-compose.prod.yml
  infra/nginx/{nginx.conf,locations.inc,netdata.htpasswd}
```

> پوشهٔ سرور **git repo نیست**؛ فایل‌ها از مخزن محلی کپی/همگام می‌شوند.
> همیشه compose و nginx را بعد از تغییر در مخزن، به سرور هم منتقل کنید.

---

## ۳) متغیرهای محیطی

- compose پروداکشن **`env_file` ندارد**؛ هر کلید باید صریح در
  `environment:` باشد. کلیدی که در `.env` هست ولی در compose نیست، داخل
  کانتینر وجود ندارد (این یک بار باگ واقعی ساخت).
- برای هر کلید جدید: `.env.example` → `config/configuration.ts` →
  `docker-compose.prod.yml` → `.env` سرور.
- حداقل‌های پروداکشن:
  - `NODE_ENV=production`، `OTP_DEV_MODE=false`
  - `AUTH_COOKIE_SECURE=true`، `AUTH_COOKIE_DOMAIN=.shomalicard.ir`
  - `APP_ORIGIN=https://shomalicard.ir,https://www.shomalicard.ir`
  - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` / `OTP_PEPPER` / `SECRETS_KEY`
    مقدار امن و **ثابت** (تغییر `SECRETS_KEY` سکرت‌های ذخیره‌شده را
    ناخوانا می‌کند).
- بعد از تغییر `.env` فقط سرویس‌های وابسته را recreate کنید:
  `docker compose -f docker-compose.prod.yml up -d --no-build api web`.

---

## ۴) انتشار نسخه v2 (رجیستری خصوصی + انتقال لایه‌ای)

v2 روی `shomalicard.ir` (پورت `8092`) با مسیر `/var/www/v2.shomalicard.ir`،
project `shomalicard-v2` و ایمیج‌های `shomalicard-v2-{api,web}` اجرا می‌شود.
Docker Hub از سرور در دسترس نیست؛ به‌جای انتقال کامل ایمیج (~۲۰۰MB)، یک
رجیستری خصوصی روی خود سرور (`127.0.0.1:5000`) داریم و فقط **لایه‌های
تغییرکرده** منتقل می‌شوند.

### ۴-۱) استقرار یک‌دستوری

```bash
scripts/deploy.sh              # build + push/pull لایه‌ای + up + health
scripts/deploy.sh --no-build   # فقط انتقال ایمیج‌های موجود
scripts/deploy.sh --fallback   # اگر رجیستری نبود: tar فشرده (zstd)
scripts/deploy.sh --rollback   # بازگشت به ایمیج‌های :prev
scripts/deploy.sh --gc         # پاک‌سازی ایمیج‌های dangling + GC رجیستری
```

اسکریپت این کارها را انجام می‌دهد:
1. ایمیج‌ها را با Dockerfileهای کش‌دار می‌سازد (`--mount=type=cache` برای npm).
2. روی سرور، کانتینر `shomalicard-v2-registry` را (در صورت نبود) بالا می‌آورد.
3. با `ssh -L` تونل امن به رجیستری می‌زند و فقط لایه‌های جدید را push می‌کند.
4. سرور `latest` را pull و تگ می‌کند، `:prev` را **قبل از** به‌روزرسانی ذخیره
   می‌کند، سپس `api web` را recreate می‌کند.
5. تا `200` شدن `https://shomalicard.ir/api/health` صبر می‌کند.

> بار اول همهٔ لایه‌ها منتقل می‌شوند (~۳ دقیقه)؛ استقرارهای بعدی با تغییر
> کوچک معمولاً **۱۵–۳۰ ثانیه** است.

### ۴-۲) پیش‌نیاز یک‌بارهٔ رجیستری

ایمیج `registry:2` باید یک‌بار روی سرور موجود باشد (Docker Hub مسدود است):

```bash
docker save registry:2 | zstd -3 | ssh root@95.38.186.227 'zstd -d | docker load'
```

اگر موجود نباشد، اسکریپت خودکار به روش tar برمی‌گردد.

### ۴-۳) تأیید بعد از انتشار

```bash
curl -sS https://shomalicard.ir/api/health
curl -sS -o /dev/null -w '%{http_code}\n' https://shomalicard.ir/login
```

- `502` چند ثانیهٔ اول طبیعی است تا upstream بالا بیاید.
- ورود را یک‌بار واقعی تست کنید (OTP + کوکی + CSRF).

### ۴-۴) بازگشت (Rollback)

```bash
scripts/deploy.sh --rollback
```

> بازگشت ایمیج، schema دیتابیس را برنمی‌گرداند. قبل از تغییرات مخرب schema،
> backup بگیرید (بخش ۶).

### ۴-۵) بهداشت دیسک رجیستری

```bash
scripts/deploy.sh --gc
```

این دستور ایمیج‌های dangling را حذف و blobهای بی‌استفادهٔ رجیستری را جمع
می‌کند (رجیستری با `REGISTRY_STORAGE_DELETE_ENABLED=true` اجرا می‌شود).
هر چند استقرار یک‌بار اجرا کنید؛ در تست واقعی، مصرف دیسک از ۷۸٪ به ۳۹٪ رسید.

---

## ۵) راه‌اندازی اولیه روی سرور تازه

1. Docker + compose plugin نصب باشد؛ `docker compose version` سالم باشد.
2. مسیر `/var/www/<domain>` بسازید و مالکیت را به کاربر deploy بدهید.
3. `docker-compose.prod.yml`، `infra/nginx/` و `.env` (دستی، 600) را کپی
   کنید.
4. گواهی: با webroot موجود، `certbot certonly --webroot -w <webroot> -d <domain>`.
   مسیر گواهی در `nginx.conf` باید با دامنه هم‌خوان باشد.
5. `netdata.htpasswd` را با `openssl passwd -apr1` بسازید (gitignored).
6. ایمیج‌ها را طبق بخش ۴ بسازید و منتقل کنید.
7. `docker compose -f docker-compose.prod.yml up -d --no-build`.
8. DNS/CDN: رکورد A/AAAA به IP سرور، حالت HTTPS، و در CDN مسیرهای
   `/api/*` و `/netdata/*` را **بدون کش** بگذارید.
9. seed اولیه: `docker compose exec api npx prisma db seed` (فقط یک‌بار).
10. چک‌لیست بخش ۴-۵ را اجرا کنید.

---

## ۶) دیتابیس، فایل و پشتیبان‌گیری

- schema در بوت با `prisma db push` اعمال می‌شود (فاز فعلی). برای مهاجرت‌های
  حساس، `prisma migrate deploy` و backup قبلی الزامی است.
- نام volumeها: `shomalicard_app_{postgres,redis,minio,netdata_*}_data`.
- backup دیتابیس:

```bash
ssh root@95.38.186.227 'cd /var/www/v2.shomalicard.ir && \
  docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U shomalicard shomalicard | gzip > /root/backup-$(date +%F).sql.gz'
```

- backup فایل‌ها (MinIO) در صورت نیاز با `mc mirror` از داخل شبکه.
- restore فقط بعد از `down` کردن api و با تأیید صریح؛ روی دیتابیس زنده
  تست نکنید.
- backupها را روی همان دیسک رها نکنید؛ به ماشین دیگر منتقل کنید.

---

## ۷) Nginx و CDN

- `infra/nginx/nginx.conf`: دو server (80 و 443)، gzip، `client_max_body_size
  20m`، `set_real_ip_from 172.16.0.0/12` (شبکه‌های داخلی داکر؛ SEC-11) و
  `real_ip_header X-Forwarded-For` + `real_ip_recursive on`.
- `locations.inc`: `/api/` → api، `/` → web، `/minio/` → MinIO،
  `/netdata/` با Basic Auth، و `/.well-known/acme-challenge/` برای تمدید.
  در `location /` هر درخواست بدون `X-Forwarded-Proto: https` با `301`
  به دامنهٔ کانونیکال هدایت می‌شود (SEC-12) و `limit_req` روی `/api/**` و
  `/api/auth/**` اعمال می‌شود.
- هدرهای امنیتی صفحه‌های HTML (HSTS، `X-Frame-Options`، `X-Content-Type-Options`،
  `Referrer-Policy`، `Permissions-Policy` با `geolocation=(self)`) در بلوک
  `location /` ست می‌شوند؛ `proxy_hide_header X-Powered-By` و
  `server_tokens off` هم در `nginx.conf` هستند. اگر CDN هدرها را حذف/بازنویسی
  کرد، همان‌ها را در پنل آروان هم ست کنید.
- CDN:
  - کش نکنید: `/api/*`، `/netdata/*`، `/login`، صفحات پنل، `Set-Cookie`.
  - کش بلندمدت: `/_next/static/*` (نام فایل hash دارد).
  - هدرهای `X-Forwarded-Proto` را حفظ کنید تا کوکی `Secure` و redirectها
    درست کار کنند.
- بعد از تغییر nginx: `docker compose -f docker-compose.prod.yml restart nginx`
  و `nginx -t` داخل کانتینر.

**توپولوژی دو‌لایه‌ی واقعی:** TLS عمومی در کانتینر چند‌دامنه‌ای
`shomalicard-nginx-1` (پورت‌های `80/443/8080`) خاتمه می‌یابد و کانفیگ آن در
`/var/www/shomalicard.ir/infra/nginx/` زندگی می‌کند (**بیرون این مخزن**).
`location /` آن به `172.18.0.1:8092` (لبهٔ اپ همین مخزن) فوروارد می‌کند و
زنجیرهٔ `X-Forwarded-For` رسیده از CDN را دست‌نخورده پاس می‌دهد. اگر آن
دایرکتوری بازنویسی شود، تغییرات `locations.inc` (پاس‌تروی XFF) و
`zzz-security.conf` (`server_tokens off`) باید دوباره اعمال شوند؛ بهتر است
به مخزن/اسکریپت استقرار منتقل شوند.

**سخت‌سازی سرور (SEC-13/15/16):** پورت منتشرشدهٔ `8092` با زنجیرهٔ
`SHOMALICARD-ORIGIN` در `DOCKER-USER` فقط برای شبکه‌های داخلی باز است
(یونیت `shomalicard-netrules.service`)؛ `fail2ban` با jail `sshd` فعال است و
`sshd` با drop-in اختصاصی سخت‌شده (`prohibit-password`، بدون احراز رمز).
رویهٔ کامل، راستی‌آزمایی و بازگشت در `docs/security-hardening.md` (بخش ۶).

---

## ۸) مانیتورینگ و بهداشت دیسک

- Netdata روی `/netdata/` منابع زندهٔ CPU/RAM/دیسک/شبکه/کانتینرها را نشان
  می‌دهد؛ مصرف هر کانتینر را از همان‌جا ببینید.
- وضعیت فعلی دیسک سرور حدود **۷۴٪** است؛ آستانهٔ هشدار: بالای ۸۵٪.
- پاکسازی **امن** (فقط چیزهای بی‌استفاده):

```bash
docker image prune -f          # ایمیج‌های dangling
docker builder prune -f --filter until=168h
rm -f /tmp/*.tar /tmp/*.tar.zst
```

- `docker system prune -a` و `volume prune` ممنوع (بخش ۱).
- لاگ کانتینرها با `max-size/max-file` محدود شده؛ اگر بازهم رشد کرد،
  `docker compose logs --tail=200` را بررسی کنید، نه حذف فایل لاگ.

---

## ۹) سناریوهای خطا

| نشانه | علت محتمل | اقدام |
|---|---|---|
| `502` بعد از deploy | API هنوز بالا نیامده / crash | `docker compose logs --tail=100 api` |
| API در crash loop | env غایب، DB در دسترس نیست، `db push` خطا | لاگ API و `docker compose ps` |
| ورود کار نمی‌کند ولی سایت باز است | `AUTH_COOKIE_*` یا `APP_ORIGIN` غلط | مقادیر env و هدر Origin را چک کن |
| `403` روی همهٔ POSTها | CSRF/Origin | کوکی `sc_csrf` و هدر `x-csrf-token` و `APP_ORIGIN` |
| تصاویر ۴۰۴ | MinIO یا `MINIO_PUBLIC_URL`/پروکسی `/minio/` | health مینیو و مسیر nginx |
| گواهی منقضی | تایمر certbot یا webroot | `certbot renew --dry-run` و لاگ تایمر |
| دیسک پر | ایمیج/بکاپ قدیمی | پاکسازی امن بخش ۸ |
| کندی شدید | RAM کم (۳GB) / swap ندارد | مصرف Netdata، محدودکردن سرویس‌های سنگین |

---

## ۱۰) چک‌لیست پروژهٔ جدید روی همین سرور

1. پورت عمومی آزاد انتخاب کنید (نه 80/443؛ الگوی موجود: 809x).
2. compose project name یکتا بگذارید تا با `shomalicard`/`rahyab` قاطی نشود.
3. Nginx جدا و volume/دیتابیس جدا؛ هیچ منبعی با پروژه‌های دیگر مشترک نکنید.
4. `.env` مستقل، 600، بدون commit.
5. گواهی جدا یا مسیر certbot مشترک با webroot جدا.
6. `mem_limit` و `logging` مثل همین compose.
7. healthcheck برای postgres/redis/minio.
8. بعد از استقرار: health، ورود، آپلود و یک عملیات نوشتن را تست کنید.
9. مانیتورینگ: Netdata همین سرور کافی است؛ سرویس جدید اضافه نکنید.
10. اگر به رهیاب وصل می‌شوید، قرارداد `docs/rahyab-interop-contract.md` را
    رعایت کنید و کد رهیاب را تغییر ندهید.

---

## ۱۱) نگهداری این سند

- هر تغییر در compose، nginx، مسیرها، پورت‌ها، گواهی یا روش انتشار باید
  همین‌جا به‌روز شود.
- تغییرات امنیتی/احراز هویت علاوه بر این سند، `docs/auth-security.md` و
  `docs/auth-changelog.md` را هم به‌روز می‌کند.
