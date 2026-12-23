import type { OrderStatus } from "./api";

export const orderStatusMap: Record<
  OrderStatus,
  { label: string; variant: "success" | "warning" | "danger" | "outline" | "brand" }
> = {
  PENDING: { label: "در انتظار پرداخت", variant: "warning" },
  PAID: { label: "پرداخت‌شده", variant: "brand" },
  SHIPPED: { label: "ارسال‌شده", variant: "success" },
  DELIVERED: { label: "تحویل‌شده", variant: "success" },
  CANCELED: { label: "لغوشده", variant: "danger" },
};

export const orderStatusTabs: Array<{ value: "" | OrderStatus; label: string }> = [
  { value: "", label: "همه" },
  { value: "PENDING", label: "در انتظار" },
  { value: "PAID", label: "پرداخت‌شده" },
  { value: "SHIPPED", label: "ارسال‌شده" },
  { value: "DELIVERED", label: "تحویل‌شده" },
  { value: "CANCELED", label: "لغوشده" },
];

export function formatStoreDate(value: string | null | undefined): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleDateString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export const deliveryModeMap: Record<
  "SELF" | "RAHYAB",
  { label: string; hint: string }
> = {
  SELF: { label: "پیک کسب‌وکار", hint: "ارسال با پیک خودم" },
  RAHYAB: { label: "رهیاب", hint: "ارسال با سرویس رهیاب" },
};

export const rahyabStatusMap: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "outline" | "brand" }
> = {
  PENDING: { label: "در انتظار زمان‌بندی", variant: "outline" },
  SEARCHING_COURIER: { label: "در جست‌وجوی سفیر", variant: "warning" },
  ASSIGNED: { label: "سفیر تخصیص یافت", variant: "brand" },
  PICKED_UP: { label: "تحویل به سفیر", variant: "brand" },
  DELIVERED: { label: "تحویل‌شده", variant: "success" },
  CANCELED: { label: "لغوشده", variant: "danger" },
  FAILED: { label: "ناموفق", variant: "danger" },
};

export const vehicleTypeMap: Record<string, string> = {
  MOTORCYCLE: "موتور",
  VAN: "وانت",
};
