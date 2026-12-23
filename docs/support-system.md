# سیستم پشتیبانی (تیکت و گفتگوی آنلاین)

این سند مرجع **قابل استفاده در سایر پروژه‌ها** برای پیاده‌سازی سیستم پشتیبانی
است. هر تغییر در رفتار، مدل داده، API یا قواعد این سیستم باید در همین سند
به‌روزرسانی شود.

## ۱) دامنه و قواعد

- دو کانال مستقل: **تیکت** (Ticket) و **گفتگوی آنلاین** (Live Chat).
- رکوردها هرگز حذف نمی‌شوند؛ فقط **بسته** و سپس **آرشیو** می‌شوند.
- بستن: `closedAt` + `closedBy` (فقط ادمین).
- آرشیو: `archivedAt`؛ رکورد از تب فعال خارج و در تب آرشیو نمایش داده می‌شود.
- آرشیو تیکت/گفتگو فقط پس از بسته‌شدن مجاز است.
- کاربر فقط به رکوردهای خودش دسترسی دارد؛ ادمین به همه.
- پاسخ ادمین وضعیت تیکت را `ANSWERED` و پاسخ کاربر آن را `OPEN` می‌کند.
- هر پاسخ ادمین یک اعلان درون‌سایتی برای کاربر ایجاد می‌کند
  (`ticket.replied` / `chat.message`).

## ۲) مدل داده (Prisma)

```prisma
enum SupportTicketStatus { OPEN ANSWERED CLOSED }
enum SupportTicketPriority { LOW NORMAL HIGH URGENT }
enum SupportAuthorRole { USER ADMIN SYSTEM }
enum ChatConversationStatus { OPEN CLOSED }

model SupportTicket {
  id            String
  userId        String
  subject       String
  category      String   @default("GENERAL")
  priority      SupportTicketPriority @default(NORMAL)
  status        SupportTicketStatus   @default(OPEN)
  lastMessageAt DateTime
  closedAt      DateTime?
  closedBy      String?
  archivedAt    DateTime?
  createdAt     DateTime
  updatedAt     DateTime
  messages      SupportTicketMessage[]
}

model SupportTicketMessage {
  id         String
  ticketId   String
  authorId   String?
  authorRole SupportAuthorRole
  body       String
  attachments Json?
  createdAt  DateTime
}

model ChatConversation {
  id             String
  userId         String
  subject        String?
  status         ChatConversationStatus @default(OPEN)
  lastMessageAt  DateTime
  unreadForUser  Int @default(0)
  unreadForAdmin Int @default(0)
  closedAt       DateTime?
  closedBy       String?
  archivedAt     DateTime?
  createdAt      DateTime
  updatedAt      DateTime
  messages       ChatMessage[]
}

model ChatMessage {
  id             String
  conversationId String
  senderId       String?
  senderRole     SupportAuthorRole
  body           String
  readAt         DateTime?
  createdAt      DateTime
}
```

ایندکس‌های لازم: `(userId, status)`، `(status, lastMessageAt)`، `archivedAt`.

## ۳) API

همه مسیرها زیر `/api` هستند و نیاز به احراز هویت دارند.

### کاربر (`/me/support`)

| متد | مسیر | توضیح |
|---|---|---|
| GET | `/tickets` | لیست تیکت‌ها (`status`, `archived`, `page`, `pageSize`) |
| POST | `/tickets` | ایجاد تیکت (`subject`, `category?`, `priority?`, `message`) |
| GET | `/tickets/:id` | جزئیات و پیام‌ها |
| POST | `/tickets/:id/messages` | پاسخ کاربر (`body`) |
| POST | `/tickets/:id/archive` | آرشیو تیکت بسته‌شده |
| GET | `/chat` | گفتگوی باز فعلی یا `null` |
| POST | `/chat` | ایجاد/ادامه گفتگو (`subject?`, `message?`) |
| GET | `/chat/:id` | جزئیات گفتگو (unread کاربر صفر می‌شود) |
| POST | `/chat/:id/messages` | ارسال پیام (`body`) |
| GET | `/chat/unread-count` | تعداد پیام‌های خوانده‌نشده |
| GET | `/chat/archive` | گفتگوهای آرشیوشده |
| POST | `/chat/:id/archive` | آرشیو گفتگوی بسته‌شده |

### ادمین (`/admin/support`)

| متد | مسیر | توضیح |
|---|---|---|
| GET | `/tickets` | لیست همه تیکت‌ها + جستجو/فیلتر |
| GET | `/tickets/:id` | جزئیات تیکت |
| POST | `/tickets/:id/messages` | پاسخ ادمین |
| POST | `/tickets/:id/close` | بستن تیکت |
| POST | `/tickets/:id/archive` | آرشیو |
| GET | `/chats` | لیست گفتگوها + `unreadForAdmin` |
| GET | `/chats/:id` | جزئیات گفتگو |
| POST | `/chats/:id/messages` | پاسخ ادمین |
| POST | `/chats/:id/close` | بستن گفتگو |
| POST | `/chats/:id/archive` | آرشیو |

## ۴) رابط کاربری

- پنل کاربر: `/dashboard/support` با تب‌های **تیکت‌ها**، **پشتیبانی آنلاین**،
  **آرشیو**.
- پنل ادمین: `/admin/support` با تب‌های **تیکت‌ها**، **گفتگوهای آنلاین**،
  **آرشیو**.
- بستن گفتگو توسط ادمین، آن را به‌صورت خودکار آرشیو می‌کند (`archivedAt`) تا
  در تب آرشیو کاربر و ادمین دیده شود؛ گفتگوهای بستهٔ قدیمی هنگام راه‌اندازی
  backfill می‌شوند.
- با ارسال پیام جدید توسط کاربر در گفتگوی آنلاین، برای همهٔ ادمین‌ها اعلان
  درون‌سایتی ساخته می‌شود (زنگولهٔ پنل ادمین).
- تب آرشیو ادمین جستجو بر اساس نام، شماره تماس یا کد ملی دارد و با کلیک روی
  هر مورد، تیکت/گفتگو باز می‌شود.
- ویجت شناور پایین سایت (`SupportWidget`) برای کاربران واردشده غیرادمین:
  - دکمه شناور با نشان پیام خوانده‌نشده.
  - باز کردن گفتگوی فعال یا ساخت گفتگوی جدید.
  - Polling هر ۸ ثانیه (بدون WebSocket) برای دریافت پیام جدید.
- ارسال پیام در تب **گفتگوهای آنلاین** پنل ادمین به‌صورت **خوش‌بینانه
  (optimistic)** است: پیام بلافاصله با یک شناسهٔ موقت در کادر چت نمایش داده
  می‌شود و ورودی پاک می‌گردد؛ پس از پاسخ سرور، پیام موقت با پیام واقعی
  جایگزین می‌شود. در صورت خطا پیام موقت حذف و متن در ورودی بازگردانده
  می‌شود. نتایج Polling با پیام‌های موجود بر اساس `id` ادغام می‌شوند تا
  پاسخ قدیمی Poll باعث حذف/پرش پیام تازه نشود.
- اعلان زنگوله در هدر و پنل‌ها از سیستم اعلان‌ها استفاده می‌کند.
- برچسب‌ها و رنگ وضعیت تیکت و اولویت در `apps/web/src/lib/support-labels.ts`
  متمرکز شده‌اند تا پنل کاربر و ادمین یکسان بمانند.
- اجزای مشترک رابط پشتیبانی (نوار تب، حباب پیام، ردیف تیکت، پنل گفتگو،
  آرشیو، نوار پاسخ) در `apps/web/src/components/support/support-ui.tsx` قرار
  دارند و هر دو پنل کاربر و ادمین از همان‌ها استفاده می‌کنند؛ تفاوت رفتار با
  props (مثل `mineRole` و `authorLabel`) اعمال می‌شود.
- نوار تب پنل‌ها کامپوننت مشترک `PanelTabs` در
  `apps/web/src/components/layout/panel-tabs.tsx` است که در صفحه‌های
  پشتیبانی و اعلان (کاربر و ادمین) استفاده می‌شود.

## ۵) نکات پیاده‌سازی برای پروژه‌های دیگر

1. ماژول `support` را با `NotificationsModule` هم‌مسیر کنید تا پاسخ ادمین
   اعلان بسازد.
2. شمارنده‌های `unreadForUser/unreadForAdmin` را در همان تراکنش ثبت پیام
   به‌روزرسانی کنید.
3. برای مقیاس بالا، Polling را با WebSocket/SSE جایگزین کنید؛ قرارداد API
   تغییر نمی‌کند.
4. متن پیام‌ها را با محدودیت طول (مثلاً ۵۰۰۰ کاراکتر) اعتبارسنجی کنید.
5. پیوست فایل: فیلد `attachments` (JSON) رزرو شده است؛ آپلود را به ماژول
   `uploads` بسپارید و فقط URL/متادیتا را ذخیره کنید.
6. برای جلوگیری از اسپم، محدودیت تعداد تیکت باز و نرخ ارسال پیام اضافه کنید.

## ۶) قانون به‌روزرسانی

هر تغییر در مدل داده، وضعیت‌ها، مسیرهای API، قواعد بستن/آرشیو یا رفتار UI
باید **در همین فایل** و در صورت اثرگذاری روی اعلان‌ها در
`docs/notification-system.md` نیز ثبت شود.
