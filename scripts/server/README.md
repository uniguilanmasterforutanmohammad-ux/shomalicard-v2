# سخت‌سازی سرور `shomalicard` (میزبان مشترک)

این دایرکتوری، فایل‌ها و رویه‌های سخت‌سازی **سیستم‌عامل سرور** را برای
بازتولیدپذیری نگه می‌دارد. مرجع توضیحی کامل: `docs/security-hardening.md`
(بخش ۶ «سخت‌سازی سرور — runbook»).

هدف: `95.38.186.227` (Ubuntu 26.04.1 LTS) که **میزبان مشترک** چند سرویس
است (classroom، rahyab، city-electric، taranom، netdata، استک قدیمی
shomalicard). هیچ‌کدام از گام‌های این‌جا به پورت‌ها یا منابع آن سرویس‌ها
دست نمی‌زند؛ اگر لازم شد، ابتدا با مالک آن سرویس هماهنگ کنید.

## فایل‌ها

| فایل | مقصد روی سرور | کار |
| --- | --- | --- |
| `shomalicard-netrules.sh` | `/usr/local/sbin/` | زنجیره‌ی `SHOMALICARD-ORIGIN` در `DOCKER-USER`: پورت منتشرشدهٔ `8092` را فقط برای شبکه‌های داخلی داکر باز می‌کند (SEC-13). |
| `systemd/shomalicard-netrules.service` | `/etc/systemd/system/` | اجرای خودکار همان اسکریپت بعد از `docker.service`. |
| `fail2ban-jail.local` | `/etc/fail2ban/jail.local` | jail `sshd` برای بروت‌فورس + whitelist آی‌پی‌های مدیریتی (SEC-15). |
| `sshd-01-arvan-root-login.conf` | `/etc/ssh/sshd_config.d/01-arvan-root-login.conf` | سخت‌سازی sshd؛ جایگزین drop-in پیش‌فرض آروان که ورود ریشه با رمز را باز می‌گذاشت (SEC-16). |
| `legacy-edge-security.conf` | `/var/www/shomalicard.ir/infra/nginx/zzz-security.conf` | `server_tokens off` روی لبهٔ عمومی TLS (SEC-14). |
| `apply-legacy-edge-xff-passthrough.sh` | (از همین مخزن اجرا) | پچ idempotent روی `locations.inc` لبهٔ عمومی: پاس‌تروی `X-Forwarded-For` (SEC-11). |
| `apply-legacy-edge-tls-hardening.sh` | (از همین مخزن اجرا) | پچ idempotent روی `nginx.conf` لبهٔ عمومی: محدودکردن سیفرهای TLS 1.2 به AEAD (SEC-21). |

> ⚠️ کانفیگ لبهٔ عمومی (`/var/www/shomalicard.ir/infra/nginx/`) بخشی از این
> مخزن نیست؛ اگر آن دایرکتوری از جای دیگری بازنویسی شود، باید
> `legacy-edge-security.conf` و پچ XFF دوباره اعمال شوند.

## اجرا (ترتیب پیشنهادی)

```bash
SERVER=root@95.38.186.227

# 1) fail2ban
scp fail2ban-jail.local "$SERVER:/etc/fail2ban/jail.local"
ssh "$SERVER" 'DEBIAN_FRONTEND=noninteractive apt-get install -y fail2ban && systemctl enable --now fail2ban && fail2ban-client status sshd'

# 2) sshd (با بالگرد بازگشت! قبل از اجرا مطمئن شوید ورود با کلید کار می‌کند)
ssh "$SERVER" 'cp --update=none /etc/ssh/sshd_config.d/01-arvan-root-login.conf \
  /etc/ssh/sshd_config.d/01-arvan-root-login.conf.bak-security'
scp sshd-01-arvan-root-login.conf "$SERVER:/etc/ssh/sshd_config.d/01-arvan-root-login.conf"
ssh "$SERVER" 'sshd -t && ( setsid nohup bash -c "sleep 300; [ -f /tmp/sshd-keep ] || \
  { cp /etc/ssh/sshd_config.d/01-arvan-root-login.conf.bak-security \
    /etc/ssh/sshd_config.d/01-arvan-root-login.conf; systemctl reload ssh; }" \
  >/dev/null 2>&1 & ) && systemctl reload ssh && sshd -T | grep -E "permitrootlogin|passwordauthentication"'
# پس از تأیید ورود کلید: ssh "$SERVER" 'touch /tmp/sshd-keep'  (بالگرد را خلع سلاح می‌کند)

# 3) پورت اپ فقط داخلی
scp shomalicard-netrules.sh "$SERVER:/usr/local/sbin/shomalicard-netrules.sh"
scp systemd/shomalicard-netrules.service "$SERVER:/etc/systemd/system/shomalicard-netrules.service"
ssh "$SERVER" 'chmod 755 /usr/local/sbin/shomalicard-netrules.sh && \
  systemctl daemon-reload && systemctl enable --now shomalicard-netrules.service && \
  iptables -S DOCKER-USER'

# 4) لبهٔ عمومی
ssh "$SERVER" 'cd /var/www/shomalicard.ir/infra/nginx && cp --update=none locations.inc locations.inc.bak-sec-fix'
scp legacy-edge-security.conf "$SERVER:/var/www/shomalicard.ir/infra/nginx/zzz-security.conf"
./apply-legacy-edge-xff-passthrough.sh "$SERVER"
./apply-legacy-edge-tls-hardening.sh "$SERVER"
ssh "$SERVER" 'docker exec shomalicard-nginx-1 nginx -t && docker exec shomalicard-nginx-1 nginx -s reload'
```

## راستی‌آزمایی

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://shomalicard.ir/                      # 200
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -H "Host: shomalicard.ir" \
     http://95.38.186.227:8092/                                                       # timeout (بسته)
curl -skI -H "Host: shomalicard.ir" https://95.38.186.227/ | grep -i "^server"        # nginx (بدون نسخه)
echo | openssl s_client -connect 95.38.186.227:443 -servername shomalicard.ir -tls1_2 \
     -cipher ECDHE-ECDSA-AES128-SHA 2>&1 | grep -E "handshake failure|Cipher is"      # CBC رد می‌شود
ssh root@95.38.186.227 'fail2ban-client status sshd; \
  iptables -S SHOMALICARD-ORIGIN; \
  docker exec shomalicard-v2-postgres-1 psql -U shomalicard -d shomalicard -tAc \
  "select ip, count(*) from audit_logs where \"createdAt\" > now() - interval '\''10 minutes'\'' group by 1 order by 2 desc limit 5"'
```

## بازگشت (Rollback)

- پورت `8092`:
  `iptables -D DOCKER-USER -p tcp -m conntrack --ctstate DNAT --ctorigdstport 8092 -j SHOMALICARD-ORIGIN`
  و `systemctl disable --now shomalicard-netrules.service`.
- sshd: `cp /etc/ssh/sshd_config.d/01-arvan-root-login.conf.bak-security
  /etc/ssh/sshd_config.d/01-arvan-root-login.conf && systemctl reload ssh`.
- لبهٔ عمومی: `cp locations.inc.bak-sec-fix locations.inc` (و حذف
  `zzz-security.conf`) سپس `nginx -s reload`.
- fail2ban: `systemctl disable --now fail2ban` (نصب باقی می‌ماند؛ برای حذف
  کامل `apt-get remove fail2ban`).
