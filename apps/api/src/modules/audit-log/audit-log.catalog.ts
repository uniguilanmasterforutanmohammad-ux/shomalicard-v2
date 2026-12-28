import { AuditLogCategory } from "../../generated/prisma/client";

export interface AuditLogCategoryDefinition {
  key: AuditLogCategory;
  label: string;
  description: string;
}

export interface AuditLogActionDefinition {
  key: string;
  category: AuditLogCategory;
  label: string;
  description: string;
}

/**
 * Human-readable definition of every category a log entry can belong to.
 * The settings screen renders these as grouped, togglable sections.
 */
export const AUDIT_LOG_CATEGORIES: AuditLogCategoryDefinition[] = [
  {
    key: AuditLogCategory.AUTH,
    label: "ورود و ثبت‌نام",
    description: "ثبت‌نام، ورود، خروج، نشست‌ها و ثبت ایمیل در پروفایل",
  },
  {
    key: AuditLogCategory.USER,
    label: "کاربر",
    description: "تغییرات پروفایل و اطلاعات کاربران",
  },
  {
    key: AuditLogCategory.WALLET,
    label: "کیف پول",
    description: "شارژ، کسر، انتقال و تغییر تنظیمات کیف پول",
  },
  {
    key: AuditLogCategory.PAYMENT,
    label: "پرداخت",
    description: "پرداخت‌ها و بازگشت وجه",
  },
  {
    key: AuditLogCategory.INQUIRY,
    label: "استعلام",
    description: "پرداخت، اجرای استعلام و ادغام حساب بر اساس کد ملی",
  },
  {
    key: AuditLogCategory.BUSINESS,
    label: "کسب‌وکار",
    description: "تغییرات کسب‌وکار، پست‌ها و دسترسی‌ها",
  },
  {
    key: AuditLogCategory.NOTIFICATION,
    label: "اعلان",
    description: "ارسال اعلان و پیام برای کاربران",
  },
  {
    key: AuditLogCategory.ADMIN,
    label: "اقدامات مدیریتی",
    description: "تغییر وضعیت، حذف و اقدامات ادمین",
  },
  {
    key: AuditLogCategory.REQUEST,
    label: "درخواست‌های سرور",
    description: "همهٔ درخواست‌های HTTP ورودی به سرور",
  },
  {
    key: AuditLogCategory.SYSTEM,
    label: "سیستم",
    description: "رویدادهای عمومی و نگهداری سیستم",
  },
];

/**
 * Every domain event the platform can record, with a Persian label and a
 * one-line description of "what happened". The settings screen lists these so
 * the admin can pick exactly what gets stored. The REQUEST category is toggled
 * as a whole (it has no fixed action list).
 */
export const AUDIT_LOG_ACTIONS: AuditLogActionDefinition[] = [
  // AUTH
  {
    key: "auth.register",
    category: AuditLogCategory.AUTH,
    label: "ثبت‌نام کاربر جدید",
    description: "ساخت حساب با شماره موبایل برای اولین بار",
  },
  {
    key: "auth.login",
    category: AuditLogCategory.AUTH,
    label: "ورود موفق",
    description: "ورود کاربر با موبایل یا ایمیل",
  },
  {
    key: "auth.logout",
    category: AuditLogCategory.AUTH,
    label: "خروج از حساب",
    description: "پایان نشست کاربر",
  },
  {
    key: "auth.email.register",
    category: AuditLogCategory.AUTH,
    label: "ثبت ایمیل در پروفایل",
    description: "تأیید و ذخیرهٔ ایمیل برای ورود با ایمیل",
  },
  {
    key: "auth.session.revoke",
    category: AuditLogCategory.AUTH,
    label: "خروج از یک نشست",
    description: "پایان دادن به یک نشست فعال کاربر از صفحهٔ نشست‌های من",
  },
  {
    key: "auth.session.revoke_all",
    category: AuditLogCategory.AUTH,
    label: "خروج از همهٔ نشست‌ها",
    description: "پایان دادن به تمام نشست‌های فعال کاربر",
  },
  {
    key: "auth.passkey.register",
    category: AuditLogCategory.AUTH,
    label: "ثبت کلید عبور",
    description: "افزودن کلید عبور (Passkey) جدید به حساب کاربر",
  },
  {
    key: "auth.passkey.login",
    category: AuditLogCategory.AUTH,
    label: "ورود با کلید عبور",
    description: "ورود موفق به حساب با کلید عبور (Passkey)",
  },
  {
    key: "auth.passkey.handoff.approve",
    category: AuditLogCategory.AUTH,
    label: "تأیید ورود با QR",
    description: "تأیید ورود به حساب در دستگاه دیگر با اسکن QR و کلید عبور",
  },
  {
    key: "auth.passkey.delete",
    category: AuditLogCategory.AUTH,
    label: "حذف کلید عبور",
    description: "حذف کلید عبور (Passkey) از حساب کاربر",
  },
  {
    key: "auth.passkey.prompt.dismiss",
    category: AuditLogCategory.AUTH,
    label: "رد پیشنهاد کلید عبور",
    description: "رد پیشنهاد فعال‌سازی کلید عبور پس از ورود پیامکی",
  },

  // USER
  {
    key: "user.profile.update",
    category: AuditLogCategory.USER,
    label: "به‌روزرسانی پروفایل",
    description: "تغییر نام، تاریخ تولد، تصویر و اطلاعات کاربر",
  },

  // WALLET
  {
    key: "wallet.topup.request",
    category: AuditLogCategory.WALLET,
    label: "درخواست شارژ کیف پول",
    description: "ساخت پرداخت برای افزایش موجودی",
  },
  {
    key: "wallet.topup.complete",
    category: AuditLogCategory.WALLET,
    label: "تکمیل شارژ کیف پول",
    description: "افزایش موجودی پس از پرداخت موفق",
  },
  {
    key: "wallet.topup",
    category: AuditLogCategory.WALLET,
    label: "افزایش موجودی",
    description: "ثبت ردیف افزایش موجودی در دفتر کیف پول",
  },
  {
    key: "wallet.admin_credit",
    category: AuditLogCategory.WALLET,
    label: "افزایش موجودی توسط ادمین",
    description: "افزودن اعتبار دستی به کیف پول کاربر",
  },
  {
    key: "wallet.admin_debit",
    category: AuditLogCategory.WALLET,
    label: "کاهش موجودی توسط ادمین",
    description: "کسر اعتبار دستی از کیف پول کاربر",
  },
  {
    key: "wallet.usage_charge",
    category: AuditLogCategory.WALLET,
    label: "کسر هزینه از کیف پول",
    description: "پرداخت هزینهٔ خدمات (اشتراک، استعلام و …)",
  },
  {
    key: "wallet.refund",
    category: AuditLogCategory.WALLET,
    label: "بازگشت وجه",
    description: "برگرداندن مبلغ به کیف پول کاربر",
  },
  {
    key: "wallet.adjustment",
    category: AuditLogCategory.WALLET,
    label: "اصلاح موجودی",
    description: "تصحیح دستی موجودی کیف پول",
  },
  {
    key: "wallet.transfer",
    category: AuditLogCategory.WALLET,
    label: "انتقال کیف به کیف",
    description: "انتقال موجودی به کاربر دیگر با کد ملی",
  },
  {
    key: "wallet.transfer_out",
    category: AuditLogCategory.WALLET,
    label: "خروجی انتقال کیف پول",
    description: "ثبت ردیف کسر انتقال در کیف پول فرستنده",
  },
  {
    key: "wallet.transfer_in",
    category: AuditLogCategory.WALLET,
    label: "ورودی انتقال کیف پول",
    description: "ثبت ردیف افزایش انتقال در کیف پول گیرنده",
  },
  {
    key: "wallet.settings.update",
    category: AuditLogCategory.WALLET,
    label: "تغییر تنظیمات کیف پول",
    description: "تغییر سقف‌ها و فعال/غیرفعال بودن کیف پول",
  },
  {
    key: "wallet.admin.status",
    category: AuditLogCategory.WALLET,
    label: "تغییر وضعیت کیف پول",
    description: "فعال یا غیرفعال‌کردن کیف پول یک کاربر",
  },

  // INQUIRY
  {
    key: "inquiry.order.paid",
    category: AuditLogCategory.INQUIRY,
    label: "پرداخت هزینهٔ استعلام",
    description: "پرداخت موفق هزینهٔ سفارش استعلام",
  },
  {
    key: "inquiry.identity",
    category: AuditLogCategory.INQUIRY,
    label: "استعلام هویتی و ادغام",
    description: "اجرای استعلام هویت و اتصال/ادغام حساب بر اساس کد ملی",
  },
  {
    key: "inquiry.shahkar",
    category: AuditLogCategory.INQUIRY,
    label: "استعلام شاهکار",
    description: "تطبیق شماره موبایل با کد ملی",
  },
  {
    key: "inquiry.card",
    category: AuditLogCategory.INQUIRY,
    label: "استعلام کارت بانکی",
    description: "استعلام شمارهٔ کارت بانکی",
  },
  {
    key: "inquiry.license",
    category: AuditLogCategory.INQUIRY,
    label: "استعلام مجوز شغلی",
    description: "استعلام مجوز شغلی",
  },

  // NOTIFICATION
  {
    key: "notification.emit",
    category: AuditLogCategory.NOTIFICATION,
    label: "ارسال اعلان",
    description: "ساخت اعلان درون‌سایتی برای کاربر",
  },

  // ADMIN
  {
    key: "admin.user.status",
    category: AuditLogCategory.ADMIN,
    label: "تغییر وضعیت کاربر",
    description: "فعال، تعلیق یا مسدودکردن حساب کاربر",
  },
  {
    key: "admin.user.delete",
    category: AuditLogCategory.ADMIN,
    label: "حذف کامل کاربر",
    description: "حذف کاربر و تمام داده‌های مرتبط",
  },
  {
    key: "admin.business.delete",
    category: AuditLogCategory.ADMIN,
    label: "حذف کسب‌وکار",
    description: "حذف کسب‌وکار توسط ادمین",
  },
  {
    key: "admin.audit-log.settings",
    category: AuditLogCategory.ADMIN,
    label: "تغییر تنظیمات تاریخچه",
    description: "تغییر مدت نگهداری یا موارد ثبت‌شده",
  },
  {
    key: "admin.audit-log.cleanup",
    category: AuditLogCategory.ADMIN,
    label: "پاک‌سازی تاریخچه",
    description: "حذف رکوردهای قدیمی‌تر از مدت نگهداری",
  },
  {
    key: "admin.taxonomy.request",
    category: AuditLogCategory.ADMIN,
    label: "بررسی درخواست شهر/دسته",
    description: "تأیید یا رد درخواست افزودن شهر یا دسته‌بندی",
  },
  {
    key: "platform.account.create",
    category: AuditLogCategory.ADMIN,
    label: "ساخت حساب پلتفرم",
    description: "افزودن حساب شبکهٔ اجتماعی/تماس به گاوصندوق پلتفرم",
  },
  {
    key: "platform.account.update",
    category: AuditLogCategory.ADMIN,
    label: "ویرایش حساب پلتفرم",
    description: "تغییر اطلاعات حساب پلتفرم",
  },
  {
    key: "platform.account.delete",
    category: AuditLogCategory.ADMIN,
    label: "حذف حساب پلتفرم",
    description: "حذف حساب پلتفرم از گاوصندوق",
  },
  {
    key: "platform.account.reveal",
    category: AuditLogCategory.ADMIN,
    label: "مشاهدهٔ گذرواژهٔ حساب پلتفرم",
    description: "افشای گذرواژهٔ رمزنگاری‌شده برای ادمین",
  },
  {
    key: "platform.account.autologin",
    category: AuditLogCategory.ADMIN,
    label: "ورود خودکار به حساب پلتفرم",
    description: "ساخت لینک ورود با نام کاربری و گذرواژهٔ پرشده",
  },
];

const ACTION_BY_KEY = new Map(AUDIT_LOG_ACTIONS.map((item) => [item.key, item]));

export function findAuditAction(
  key: string,
): AuditLogActionDefinition | undefined {
  const exact = ACTION_BY_KEY.get(key);
  if (exact) {
    return exact;
  }
  // Dynamic actions such as `inquiry.identity.success` map to the group key
  // `inquiry.identity`.
  for (const [catalogKey, definition] of ACTION_BY_KEY) {
    if (key.startsWith(`${catalogKey}.`)) {
      return definition;
    }
  }
  return undefined;
}

/**
 * True when an action is switched off in settings. A disabled group key (e.g.
 * `inquiry.identity`) also switches off its children (`inquiry.identity.success`).
 */
export function isActionDisabled(disabled: string[], action: string): boolean {
  return disabled.some(
    (key) => action === key || action.startsWith(`${key}.`),
  );
}

const METHOD_VERBS: Record<string, string> = {
  GET: "دریافت",
  POST: "ثبت/ارسال",
  PUT: "به‌روزرسانی",
  PATCH: "به‌روزرسانی",
  DELETE: "حذف",
  OPTIONS: "بررسی",
};

const PATH_AREAS: Array<[RegExp, string]> = [
  [/^\/api\/auth\/otp/, "کد یکبارمصرف ورود"],
  [/^\/api\/auth/, "احراز هویت"],
  [/^\/api\/me\/inquiries/, "استعلام‌های کاربر"],
  [/^\/api\/me\/notifications/, "اعلان‌های کاربر"],
  [/^\/api\/me\/support/, "پشتیبانی کاربر"],
  [/^\/api\/me\/wallet/, "کیف پول کاربر"],
  [/^\/api\/me\/messages/, "پیام‌های کاربر"],
  [/^\/api\/me/, "اطلاعات کاربر"],
  [/^\/api\/users\/me/, "پروفایل کاربر"],
  [/^\/api\/admin\/audit-log/, "تاریخچهٔ سیستم"],
  [/^\/api\/admin/, "پنل مدیریت"],
  [/^\/api\/business-admins/, "ادمین‌های کسب‌وکار"],
  [/^\/api\/business-access/, "دسترسی کسب‌وکار"],
  [/^\/api\/business/, "کسب‌وکار"],
  [/^\/api\/store/, "فروشگاه"],
  [/^\/api\/posts/, "پست‌ها"],
  [/^\/api\/wallet/, "کیف پول"],
  [/^\/api\/users/, "کاربران"],
  [/^\/api\/categories/, "دسته‌بندی‌ها"],
  [/^\/api\/cities/, "شهرها"],
  [/^\/api\/reviews/, "نظرات"],
  [/^\/api\/banner-ads/, "بنرهای تبلیغاتی"],
  [/^\/api\/home-sections/, "کادرهای صفحه اصلی"],
  [/^\/api\/boosts/, "افزایش بازدید"],
  [/^\/api\/inquiries/, "استعلام‌ها"],
  [/^\/api\/payments/, "پرداخت‌ها"],
  [/^\/api\/notifications/, "اعلان‌ها"],
  [/^\/api\/support/, "پشتیبانی"],
  [/^\/api\/stats/, "آمار"],
  [/^\/api\/uploads/, "بارگذاری فایل"],
  [/^\/api\/ai/, "هوش مصنوعی"],
  [/^\/api\/seo/, "سئو"],
  [/^\/api\/feed/, "فید"],
  [/^\/api\/public/, "بخش عمومی"],
];

/**
 * Builds the one-line Persian description stored as the request log summary,
 * e.g. «دریافت اعلان‌های کاربر — مسیر /api/me/notifications (پاسخ ۲۰۰)».
 */
export function describeHttpRequest(
  method: string,
  path: string,
  statusCode: number,
): string {
  const verb = METHOD_VERBS[method.toUpperCase()] ?? method.toUpperCase();
  const area = PATH_AREAS.find(([pattern]) => pattern.test(path))?.[1];
  const where = area ? area : `مسیر ${path}`;
  return `${verb} ${where} (پاسخ ${statusCode})`;
}
