export const SITE_NAME = "شمالی‌کارت";
export const SITE_DESCRIPTION =
  "آگهی‌های نیازمندی، فروش و استخدام و ابزارهای مدیریت کسب‌وکار در یک پلتفرم فارسی.";

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? "https://shomalicard.ir";
  return raw.replace(/\/+$/, "");
}
