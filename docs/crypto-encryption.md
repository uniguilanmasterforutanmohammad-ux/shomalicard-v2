# راهنمای رمزنگاری و محافظت از دادهٔ حساس

این سند روش محافظت از دادهٔ حساس شمالی‌کارت (گذرواژهٔ حساب‌های پلتفرم، و
آیندهٔ رمزنگاری دادهٔ کسب‌وکارها مانند شماره‌های تماس و نتایج استعلام) را
مستند می‌کند و منابع را معتبر نگه می‌دارد.

> اصل اول: **گذرواژه‌ای که فقط باید بررسی شود، هش می‌شود؛ داده‌ای که باید
> دوباره خوانده شود، رمزنگاری برگشت‌پذیر می‌شود.** این دو هرگز نباید قاطی شوند.

---

## ۱) رمزنگاری برگشت‌پذیر (Reversible) — پیاده‌سازی‌شده

برای مقادیری که باید بعداً خوانده شوند (مثل گذرواژهٔ حساب‌های پلتفرم، و
آیندهٔ اعتبارنامهٔ رهیاب/سرویس‌ها) از **AES-256-GCM** استفاده می‌کنیم:

- تأیید اعتبار داده (AEAD) → جلوگیری از دست‌کاری.
- امن در برابر حملات padding-oracle نسبت به حالت‌های CBC.
- منبع: [NIST SP 800-38D — GCM](https://csrc.nist.gov/pubs/sp/800/38/d/final)،
  [FIPS 197 — AES](https://csrc.nist.gov/pubs/fips/197/final).

کلید از `SECRETS_KEY` (base64، ۳۲ بایت) می‌آید. اگر تنظیم نشده باشد (فقط برای
سازگاری محیط توسعه) به‌صورت قطعی از `JWT_SECRET` مشتق می‌شود و هشدار لاگ
می‌شود؛ در پروداکشن همیشه `SECRETS_KEY` تعیین کنید
([NIST SP 800-57 Part 1 Rev 5 — مدیریت کلید](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)).

قالب payload: `v1.<iv>.<authTag>.<ciphertext>` (هر بخش base64url). پیشوند نسخه
اجازهٔ چرخش الگوریتم/کلید در آینده را می‌دهد.

### جداسازی کلید با HKDF (تازه‌ترین بهبود)

استفادهٔ یک کلید برای همهٔ خانواده‌های رمز، اثر «آبشاری» (blast radius) را بالا
می‌برد. برای همین از **HKDF-SHA256** (RFC 5869) یک زیرکلید مخصوص هر زمینه
می‌سازیم:

- master key = `SECRETS_KEY`
- `salt = "shomalicard:secrets:v1:<context>"` (context مثل `platform-account`)
- خروجی = ۳۲ بایت → کلید همان خانواده

منبع: [RFC 5869 — HKDF](https://www.rfc-editor.org/rfc/rfc5869).

پیاده‌سازی: `apps/api/src/common/crypto/secret-crypto.service.ts`
(`encryptWithContext` / `decryptWithContext`). متدهای قدیمی `encrypt`/`decrypt`
روی کلید اصلی مانده‌اند تا دادهٔ موجود نشکند.

مصرف‌کنندهٔ فعلی: `apps/api/src/modules/platform-accounts/` با
`context = "platform-account"`.

---

## ۲) هش‌کردن گذرواژه (یک‌طرفه) — برای ورود با رمز

هرگاه گذرواژهٔ کاربر/ادمین اضافه شد (ورود با رمز کنار OTP)، باید با یک تابع
**memory-hard** هش شود، نه SHA خام:

| الگوریتم | توصیه | منبع |
| --- | --- | --- |
| **Argon2id** | گزینهٔ اول | [RFC 9106](https://www.rfc-editor.org/rfc/rfc9106) |
| scrypt | جایگزین | [RFC 7914](https://www.rfc-editor.org/rfc/rfc7914) |
| bcrypt | سازگاری قدیمی | — |
| PBKDF2-HMAC-SHA256 | فقط وقتی Argon2/scrypt ممکن نیست | [RFC 8018](https://www.rfc-editor.org/rfc/rfc8018) |

پارامترهای پیشنهادی: طبق
[OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
برای Argon2id حداقل `m=19 MiB, t=2, p=1` (نمونهٔ رایج `m=47 MiB, t=1, p=1`)؛
پارامترها را با سخت‌افزار سرور کالیبره کنید تا هر هش ~۰.۵ ثانیه طول بکشد.

سایر قواعد ([NIST SP 800-63B](https://csrc.nist.gov/pubs/sp/800/63/b/upd2/final)):

- طول حداقل ۸–۱۲ نویسه؛ بررسی نبودِ گذرواژهٔ لو‌رفته (breach list).
- Salt یکتا و تصادفی برای هر کاربر (در Argon2/scrypt/bcrypt خودکار است).
- هرگز گذرواژهٔ خام را لاگ نکنید.

> وضعیت فعلی: ورود اصلی سایت با **OTP موبایل** است و جدول `users` ستون
> `passwordHash` دارد ولی هنوز استفاده نمی‌شود. اگر احراز هویت با رمز اضافه شد،
> از همان روز باید Argon2id (کتابخانهٔ `@node-rs/argon2` یا `argon2`) در
> `apps/api/src/modules/auth/` استفاده شود.

---

## ۳) نقشهٔ راه: رمزنگاری دادهٔ کسب‌وکار (شماره‌ها و استعلام‌ها)

هدف: اگر دیتابیس لو رفت، شماره‌های تماس و نتایج استعلام برای مهاجم بی‌مصرف
باشد. طرح پیشنهادی:

1. **رمزنگاری ستونی برگشت‌پذیر** با همان `SecretCryptoService` و
   `context = "business-phone"` / `"inquiry-payload"` روی فیلدهای حساس.
2. **فهرست کور (Blind Index)** برای جست‌وجوی برابری: یک ستون دوم با مقدار
   `HMAC-SHA256(key=<context-blind-index>, normalizedValue)`. جست‌وجو روی این
   ستون انجام می‌شود، نه روی متن رمزشده.
3. **معما‌سازی جست‌وجوی بخشی**: برای «شامل‌بودن» و مرتب‌سازی، یا نرمال‌سازی +
   bucket، یا استفاده از **Format-Preserving Encryption** (FF1، RFC 9303 /
   NIST SP 800-38G) — ولی با احتیاط: NIST برای طراحی‌های جدید محدودیت‌هایی
   گذاشته است. برای واکشی UI معمولاً همان فهرست کور کافی است.
4. **چرخش کلید**: هر بلوک داده یک شناسهٔ نسخه دارد؛ با معرفی نسخهٔ جدید،
   رمزگشایی قدیمی و رمزگذاری مجدد (lazy re-encrypt) انجام می‌شود.
5. **رمزنگاری حالت سکون دیسک** (LUKS/Cloud) مکمل است، نه جایگزین رمزنگاری
   ستونی — چون در صورت دسترسی با کاربر دیتابیس بی‌اثر است.

منابع: [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)،
[RFC 9303 (FF1)](https://www.rfc-editor.org/rfc/rfc9303)،
[NIST SP 800-38G](https://csrc.nist.gov/pubs/sp/800/38/g/upd1/final).

---

## ۴) گاوصندوق حساب‌های پلتفرم (پیاده‌شده)

`apps/api/src/modules/platform-accounts/`:

- `secret` خام از ادمین می‌گیرد و با `encryptWithContext("platform-account", …)`
  ذخیره می‌کند؛ در پاسخ‌ها فقط `hasSecret: true/false` برمی‌گردد.
- `GET /admin/platform-accounts/:id/reveal` رمزگشایی می‌کند و هر مشاهده را در
  **تاریخچهٔ سیستم** (`platform.account.reveal`) ثبت می‌کند.
- `GET /admin/platform-accounts/:id/auto-login` یک URL با نام کاربری/گذرواژهٔ
  پرشده می‌سازد (فیلدهای `usernameField`/`passwordField`) و رویداد
  `platform.account.autologin` را ثبت می‌کند.
- `apps/api/src/modules/platform-accounts/` و سند `docs/audit-log.md` را با هر
  تغییر هم‌گام نگه دارید.

> هشدار: «ورود خودکار» با کوئری‌استرینگ، گذرواژه را در URL و تاریخچهٔ مرورگر
> می‌گذارد. برای سرویس‌هایی که از این الگو پشتیبانی نمی‌کنند این کار بی‌اثر است؛
> گذرواژهٔ ذخیره‌شده هدف اصلی است، نه auto-fill.

---

## ۵) چک‌لیست امنیتی

- [ ] `SECRETS_KEY` در پروداکشن تنظیم و پشتیبان‌گیری امن شده باشد.
- [ ] کلیدهای نشان/پیامک/درگاه هرگز به باندل مرورگر نروند.
- [ ] هر خانوادهٔ داده context مستقل HKDF داشته باشد.
- [ ] گذرواژهٔ برگشت‌پذیر را هش نکنید و بالعکس.
- [ ] هر «نمایش رمز / خروجی گرفتن» در تاریخچهٔ سیستم ثبت شود.
- [ ] چرخش کلید و نسخهٔ payload از روز اول پیش‌بینی شده باشد.
