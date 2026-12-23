export const outboundStatusLabels: Record<string, string> = {
  PENDING: "در صف",
  SENT: "ارسال‌شده",
  FAILED: "ناموفق",
  SKIPPED: "ردشده",
};

export const outboundStatusVariant: Record<
  string,
  "success" | "warning" | "danger"
> = {
  PENDING: "warning",
  SENT: "success",
  FAILED: "danger",
  SKIPPED: "warning",
};

export const outboundBillingLabels: Record<string, string> = {
  PENDING: "در انتظار کسر",
  CHARGED: "کسر شد",
  FAILED: "ناموفق",
  SKIPPED: "بدون هزینه",
};
