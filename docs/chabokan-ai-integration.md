# راهنمای اتصال به هوش مصنوعی چابکان

این سند یک راهنمای قابل‌استفاده در سایر پروژه‌های Node.js/NestJS است. هدف آن
اتصال امن به سرویس سازگار با OpenAI در چابکان، مدیریت مدل‌ها و استفاده از
پاسخ مدل برای تولید محتوای ساختاریافته (در این پروژه: HTML/CSS بنر تبلیغاتی)
است.

مستندات رسمی چابکان:

- <https://docs.chabokan.net/ai/>
- <https://docs.chabokan.net/ai/setup/>
- <https://docs.chabokan.net/ai/api-clients/>
- <https://docs.chabokan.net/ai/model-selection/>
- <https://docs.chabokan.net/ai/production/>

> ⚠️ کلید API فقط باید در `.env` سرور قرار بگیرد. هرگز آن را در
> `NEXT_PUBLIC_*`، کد مرورگر، مخزن Git یا پاسخ API قرار ندهید.

## ۱) متغیرهای محیطی

```dotenv
# کلید API سرویس هوش مصنوعی چابکان
CHABOKAN_AI_API_KEY=

# آدرس پایه سازگار با OpenAI
CHABOKAN_AI_BASE_URL=https://ai.chabokan.net/v1

# مدل پیش‌فرض اولیه
CHABOKAN_AI_MODEL=deepseek/deepseek-v4.1-flash-1214

# مهلت درخواست خروجی (میلی‌ثانیه)
CHABOKAN_AI_TIMEOUT_MS=120000
```

نکته: شناسه دقیق مدل‌های فعال را همیشه با `GET /v1/models` و همان کلید API
بررسی کنید. شناسه‌ها ممکن است در طول زمان تغییر کنند یا برای حساب شما فعال
نباشند. مدل پیش‌فرض این پروژه `deepseek/deepseek-v4.1-flash-1214` است، اما
ادمین می‌تواند از پنل «مدل‌های هوش مصنوعی» مدل دیگری را اضافه و فعال کند.

## ۲) قرارداد API

سرویس چابکان در این پروژه از مسیرهای سازگار با OpenAI استفاده می‌کند:

### فهرست مدل‌ها

```http
GET https://ai.chabokan.net/v1/models
Authorization: Bearer $CHABOKAN_AI_API_KEY
```

### گفت‌وگو / تولید متن

```http
POST https://ai.chabokan.net/v1/chat/completions
Authorization: Bearer $CHABOKAN_AI_API_KEY
Content-Type: application/json

{
  "model": "deepseek/deepseek-v4.1-flash-1214",
  "messages": [
    { "role": "system", "content": "You are a helpful assistant." },
    { "role": "user", "content": "سلام" }
  ],
  "temperature": 0.35,
  "max_tokens": 2500,
  "reasoning": { "effort": "none" }
}
```

پاسخ در `choices[0].message.content` قرار می‌گیرد. این مقدار ممکن است رشته یا
آرایه‌ای از بخش‌های `{ type, text }` باشد؛ هر دو حالت را پشتیبانی کنید.

> ⚠️ مدل‌های reasoning (مانند `deepseek/deepseek-v4.1-flash-1214`) به‌صورت
> پیش‌فرض با `reasoning` فعال و effort بالا اجرا می‌شوند. اگر `max_tokens` کم
> باشد، کل بودجه صرف reasoning می‌شود و `content` خالی برمی‌گردد (خطای چابکان:
> `502 upstream_empty_completion`). برای تولید بنر HTML/CSS مقدار
> `reasoning: { "effort": "none" }` (یا `"low"`) بفرستید و `max_tokens` را
> حداقل ۴۰۰۰ بگذارید.

> در مستندات چابکان در زمان نگارش این سند، endpoint اختصاصی تولید تصویر
> مستند نشده بود. به همین دلیل بنر تبلیغاتی این پروژه با
> `chat/completions` به‌صورت **HTML/CSS** تولید می‌شود، نه تصویر بیت‌مپ.

## ۳) نمونه کلاینت Node.js (بدون SDK)

```ts
type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export async function chabokanChat(input: {
  model: string;
  messages: ChatMessage[];
  baseUrl?: string;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high" | "max";
}) {
  const apiKey = process.env.CHABOKAN_AI_API_KEY ?? "";
  if (!apiKey) {
    throw new Error("CHABOKAN_AI_API_KEY is not configured");
  }

  const baseUrl = (
    input.baseUrl ??
    process.env.CHABOKAN_AI_BASE_URL ??
    "https://ai.chabokan.net/v1"
  ).replace(/\/+$/, "");

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    Number(process.env.CHABOKAN_AI_TIMEOUT_MS ?? 120000),
  );

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: input.model,
        messages: input.messages,
        temperature: input.temperature ?? 0.35,
        max_tokens: input.maxTokens ?? 2500,
        ...(input.reasoningEffort
          ? { reasoning: { effort: input.reasoningEffort } }
          : {}),
      }),
      signal: controller.signal,
    });

    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Chabokan AI HTTP ${response.status}: ${text.slice(0, 300)}`);
    }

    const payload = JSON.parse(text) as {
      choices?: Array<{
        message?: {
          content?: string | Array<{ type?: string; text?: string }>;
        };
      }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
        cost?: number | string;
        prompt_tokens_details?: { cached_tokens?: number };
        completion_tokens_details?: { reasoning_tokens?: number };
      };
    };
    const raw = payload.choices?.[0]?.message?.content;
    const content = Array.isArray(raw)
      ? raw.map((part) => part.text ?? "").join("")
      : raw ?? "";

    if (!content.trim()) {
      throw new Error("Chabokan AI returned an empty response");
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}
```

### ۳٫۰٫۱) مصرف و هزینه واقعی در پاسخ

پاسخ `POST /v1/chat/completions` علاوه بر `usage` استاندارد، هزینه واقعی همان
درخواست را هم برمی‌گرداند:

```json
{
  "usage": {
    "prompt_tokens": 515,
    "completion_tokens": 2218,
    "total_tokens": 2733,
    "prompt_tokens_details": { "cached_tokens": 0 },
    "completion_tokens_details": { "reasoning_tokens": 0 },
    "cost": 0.00095
  }
}
```

همین مقدار در هدرهای `x-chabokan-cost-usd`، `x-chabokan-tokens` و
`x-chabokan-reasoning-tokens` هم می‌آید. **برای تسویه نهایی از `usage.cost`
استفاده کنید، نه از ضرب توکن در قیمت `GET /models`**؛ چون نرخ مؤثر حساب
می‌تواند با نرخ کاتالوگ متفاوت باشد و لاگ درخواست‌های چابکان هم همین عدد را
نشان می‌دهد. ضرب توکن در قیمت کاتالوگ فقط برای **برآورد اولیه قبل از ساخت**
و به‌عنوان fallback در صورت نبود `usage.cost` مناسب است.

نکته: `completion_tokens` شامل توکن‌های reasoning است؛
`completion_tokens_details.reasoning_tokens` صرفاً تفکیک آن است و نباید دوباره
به `completion_tokens` اضافه شود. برای غیرفعال کردن reasoning از
`reasoning: { effort: "none" }` استفاده کنید (پارامتر پشتیبانی‌شده در
`GET /models`).

## ۳٫۱) قیمت مدل‌ها و برآورد هزینه

پاسخ `GET /v1/models` برای هر مدل یک شیء `pricing` بر حسب **دلار به ازای هر
توکن** برمی‌گرداند:

```json
{
  "id": "deepseek/deepseek-v4.1-flash-1214",
  "pricing": {
    "prompt": "0.000000027",
    "completion": "0.000000135",
    "request": "0",
    "image": "0",
    "web_search": "0",
    "internal_reasoning": "0",
    "input_cache_read": "0.000000027",
    "input_cache_write": "0.000000027"
  }
}
```

مقادیر رشته‌ای هستند و باید با `Number()` به عدد تبدیل شوند. برای برآورد
هزینه یک پرامپت:

1. `promptTokens` را با heuristic طول متن (`ceil(length / 3.5)`) روی
   system prompt + user prompt تخمین بزنید.
2. `completionTokens` را با میانگین واقعی خروجی (در این پروژه ۲۰۰۰) تخمین
   بزنید؛ سقف `max_tokens` (۴۰۰۰) فقط برای درخواست واقعی است.
3. `costUsd = promptTokens × pricing.prompt + completionTokens × pricing.completion`
4. نرخ روز دلار را از `https://www.tgju.org/profile/price_dollar_rl` بگیرید.
   مقدار صفحه به **ریال** است؛ برای تومان بر ۱۰ تقسیم کنید.
5. `costToman = ceil(costUsd × usdRateToman)`
6. قیمت نهایی = `max(حداقل قیمت ادمین, costToman)`

نکته پیاده‌سازی: برای جلوگیری از هزینه اضافه، نرخ دلار با fetch مستقیم و
regex روی HTML صفحه TGJU خوانده می‌شود (بدون فراخوانی مدل). قیمت مدل‌ها از
`GET /models` (رایگان) خوانده می‌شود. نتیجه هر دو کش می‌شود (نرخ دلار ۱۰
دقیقه، قیمت مدل ۶۰ دقیقه) و آخرین نرخ دلار در دیتابیس نگه داشته می‌شود تا در
صورت خطای TGJU به‌عنوان fallback استفاده شود. اگر regex روی HTML صفحه شکست
بخورد، مدل فعال چابکان با یک درخواست کوتاه (`max_tokens: 50`،
`reasoning: none`) فقط عدد را از متن صفحه استخراج می‌کند.

**مهم:** `POST /chat/completions` هزینه‌بر است. برآورد قیمت و پیش‌نمایش پنل
ادمین هرگز نباید `chat/completions` صدا بزند؛ فقط بعد از پرداخت کاربر و با
فراخوانی صریح `POST .../:id/generate` این درخواست ارسال می‌شود.

## ۴) مدیریت مدل‌ها در دیتابیس

به‌جای hardcode کردن مدل در کد، جدول `ai_models` را نگه دارید:

| فیلد | توضیح |
| --- | --- |
| `provider` | فعلاً `CHABOKAN` |
| `modelId` | شناسه دقیق مدل، مثل `deepseek/deepseek-v4.1-flash-1214` |
| `displayName` | نام نمایشی در پنل ادمین |
| `baseUrl` | اختیاری؛ در صورت خالی بودن از env استفاده می‌شود |
| `isActive` | فقط مدل‌های فعال قابل استفاده‌اند |
| `isDefault` | مدل انتخابی پیش‌فرض؛ فقط یکی در هر provider |
| `sortOrder` | ترتیب نمایش |

قواعد پیشنهادی:

- در شروع برنامه، اگر هیچ مدلی برای `CHABOKAN` وجود ندارد، مدل پیش‌فرض env را
  seed کنید.
- هنگام فعال کردن `isDefault`، پرچم `isDefault` مدل‌های دیگر را در یک تراکنش
  خاموش کنید.
- هنگام انتخاب مدل برای درخواست، اولویت را به `isDefault` و سپس `sortOrder`
  بدهید.
- مدل غیرفعال هرگز نباید به سرویس خارجی ارسال شود.

## ۵) مدیریت خطا و timeout

خطاهای HTTP را به پیام‌های قابل‌فهم برای کاربر نگاشت کنید:

| وضعیت | پیام پیشنهادی |
| --- | --- |
| `401` | کلید API چابکان نامعتبر است |
| `402` | اعتبار سرویس هوش مصنوعی کافی نیست |
| `404` | مدل انتخاب‌شده پیدا نشد |
| `429` | سقف مصرف تکمیل شده است |
| `5xx` | سرویس موقتاً پاسخ نمی‌دهد |
| timeout/abort | ارتباط برقرار نشد؛ دوباره تلاش کنید |

همیشه `AbortController` و timeout داشته باشید. در لاگ‌ها فقط بخش کوتاهی از
پاسخ خطا را ثبت کنید و کلید API یا داده‌های حساس را log نکنید.

## ۶) تولید خروجی ساختاریافته (HTML/CSS)

برای تولید بنر:

1. یک system prompt سخت‌گیرانه بدهید که فقط HTML fragment با `<style>` داخلی
   برگرداند.
2. JavaScript، iframe، form، رویدادهای `on*`، `javascript:` و
   `@import` را در prompt ممنوع کنید.
3. خروجی مدل را در سمت سرور **پاک‌سازی** کنید؛ به prompt اعتماد نکنید.
4. خروجی را داخل `<iframe sandbox="">` و با `srcDoc` نمایش دهید تا CSS/JS
   نتواند به صفحه اصلی نشت کند.
5. برای لینک کلیک، به‌جای لینک داخل HTML، یک overlay جداگانه روی iframe قرار
   دهید و کلیک را در سرور ثبت کنید.

## ۷) نکات production

- درخواست‌های تولید محتوا کند و هزینه‌بر هستند؛ rate-limit و سهمیه کاربری
  اضافه کنید.
- برای بار بالا از صف (BullMQ/Redis) استفاده کنید.
- پاسخ‌های مدل را cache نکنید مگر با کلید یکتا و سیاست انقضا.
- مدل‌ها را از پنل ادمین قابل مدیریت نگه دارید تا تغییر شناسه مدل نیاز به
  deploy نداشته باشد.
- در صورت افزودن endpoint تصویر در آینده، آن را در یک سرویس جداگانه با همان
  قرارداد env و مدیریت خطا پیاده کنید.

## ۸) پیاده‌سازی این پروژه

- کلاینت: `apps/api/src/modules/ai/chabokan-ai.service.ts`
- رجیستری مدل‌ها: `apps/api/src/modules/ai/ai-models.service.ts`
- کنترلر ادمین: `apps/api/src/modules/ai/ai-models-admin.controller.ts`
- صفحه ادمین: `/admin/ai-models`
- مصرف‌کننده اصلی: `apps/api/src/modules/banner-ads/banner-ads.service.ts`

هر تغییر در قرارداد چابکان، مدل پیش‌فرض یا نحوه فراخوانی باید در همین سند
ثبت شود.
