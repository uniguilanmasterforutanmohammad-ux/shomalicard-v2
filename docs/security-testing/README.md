# شواهد خام آزمون‌های امنیتی (Raw Evidence)

تاریخ اجرا: **2026-12-27** · هدف: `https://shomalicard.ir` و میزبان
`95.38.186.227` · تفسیر و نقشهٔ اقدام در [`../security-testing.md`](../security-testing.md)
و کنترل‌ها/یافته‌ها در [`../security-hardening.md`](../security-hardening.md).

این پوشه خروجی خام ابزارها را برای شواهد (evidence) نگه می‌دارد. خلاصه و
تحلیل در سند `security-testing.md` است؛ اینجا فقط خروجی دست‌نخورده‌ی ابزار.

## فایل‌ها

| فایل | ابزار | هدف | نتیجهٔ کلیدی |
| --- | --- | --- | --- |
| `2026-12-27-zap-active-scan.json` | OWASP ZAP 2.17.1 (spider+passive+active، ۱۰m24s) | سایت زنده | ۰ High، ۳ Medium (CSP)، چند Low/Info؛ تنها مورد قابل‌اقدام SEC-22 (اصلاح شد) |
| `2026-12-27-testssl-cdn-edge.json` / `.log` | testssl.sh 3.2 | لبهٔ CDN آروان (`shomalicard.ir:443`) | TLS1.2/1.3، HSTS، HTTP/2؛ ۱ Medium (BREACH) و چند Low (سیفر CBC سمت CDN) |
| `2026-12-27-testssl-origin.json` / `.log` | testssl.sh 3.2 | اوریجین `95.38.186.227:443` | TLS1.2/1.3، بدون پروتکل منسوخ؛ پس از SEC-21 سیفرهای CBC بسته شدند |
| `2026-12-27-nuclei.log` | nuclei 3.11.1 (۳۹۱۸ تمپلیت) | سایت زنده | **۰ یافته** در ۱۰٬۰۶۸ درخواست؛ ۵۵ خطا همه ۴۲۹ (محدودیت نرخ خودمان) |
| `2026-12-27-nuclei-findings.txt` | nuclei | سایت زنده | خالی (۰ یافته) |

## بازتولید

```bash
# OWASP ZAP (baseline/active)
zap.sh -cmd -quickurl https://shomalicard.ir -quickout zap-report.json
# TLS لبه و اوریجین
testssl.sh --quiet shomalicard.ir:443
testssl.sh --quiet --ip 95.38.186.227 --sni shomalicard.ir shomalicard.ir:443
# کشف سطح/CVE
nuclei -u https://shomalicard.ir -severity critical,high,medium
```

> نکته: خروجی‌ها اوریجین را هم با `--resolve`/`--sni` می‌توان بازتولید کرد تا
> اثر CDN از سخت‌سازی خودمان جدا شود. برای تغییرات هدر لبه (SEC-22) پس از هر
> استقرار، مسیرهای `/_next/static/*`، `/api/*` و `/minio/*` را جداگانه
> `curl -I` کنید.
