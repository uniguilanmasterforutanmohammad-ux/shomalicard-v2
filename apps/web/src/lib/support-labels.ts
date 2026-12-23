type BadgeVariant = "success" | "warning" | "default";

export const ticketStatusLabels: Record<string, string> = {
  OPEN: "باز",
  ANSWERED: "پاسخ داده‌شده",
  CLOSED: "بسته",
};

export const ticketStatusVariant: Record<string, BadgeVariant> = {
  OPEN: "warning",
  ANSWERED: "success",
  CLOSED: "default",
};

export const ticketPriorityLabels: Record<string, string> = {
  LOW: "کم",
  NORMAL: "عادی",
  HIGH: "بالا",
  URGENT: "فوری",
};
