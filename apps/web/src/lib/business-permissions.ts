import type {
  BusinessAccess,
  BusinessAdminPermission,
} from "@/lib/api";

export const BUSINESS_PERMISSION_LABELS: Record<
  BusinessAdminPermission,
  { label: string; description: string }
> = {
  BUSINESS_EDIT: {
    label: "ویرایش اطلاعات کسب‌وکار",
    description: "تغییر نام، توضیحات، آدرس، تصاویر و اطلاعات تماس",
  },
  POSTS_MANAGE: {
    label: "مدیریت پست‌ها",
    description: "ساخت، ویرایش و حذف پست‌های کسب‌وکار",
  },
  POSTS_MODERATE: {
    label: "بررسی نظرات پست‌ها",
    description: "تأیید یا حذف نظرات کاربران روی پست‌ها",
  },
  BOOSTS_MANAGE: {
    label: "افزایش بازدید",
    description: "خرید و مدیریت بسته‌های افزایش بازدید",
  },
  BANNER_ADS_MANAGE: {
    label: "بنرهای تبلیغاتی",
    description: "ساخت و مدیریت بنرهای تبلیغاتی کسب‌وکار",
  },
  SUBSCRIPTION_MANAGE: {
    label: "اشتراک کسب‌وکار",
    description: "خرید، تمدید و تغییر اشتراک",
  },
  TUITION_MANAGE: {
    label: "شهریه و اعضا",
    description: "مدیریت اعضا، شهریه و پرداخت‌ها",
  },
  ADMINS_MANAGE: {
    label: "مدیریت ادمین‌ها",
    description: "افزودن، ویرایش و لغو دسترسی ادمین‌های دیگر",
  },
};

export const BUSINESS_PERMISSION_ORDER: BusinessAdminPermission[] = [
  "BUSINESS_EDIT",
  "POSTS_MANAGE",
  "POSTS_MODERATE",
  "BOOSTS_MANAGE",
  "BANNER_ADS_MANAGE",
  "SUBSCRIPTION_MANAGE",
  "TUITION_MANAGE",
  "ADMINS_MANAGE",
];

export function hasBusinessAccess(
  access: BusinessAccess | undefined,
  permission: BusinessAdminPermission,
): boolean {
  if (!access) {
    return true;
  }
  return access.isOwner || access.permissions.includes(permission);
}
