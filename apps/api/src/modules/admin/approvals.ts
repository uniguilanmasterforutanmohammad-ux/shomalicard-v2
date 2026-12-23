export const APPROVAL_TYPES = [
  "business",
  "report",
  "banner",
  "review",
  "post",
] as const;
export type ApprovalType = (typeof APPROVAL_TYPES)[number];

export const APPROVAL_ACTIONS = ["approve", "reject"] as const;
export type ApprovalAction = (typeof APPROVAL_ACTIONS)[number];

export const DEFAULT_BUSINESS_REJECTION = "اطلاعات نیاز به اصلاح دارد";
export const DEFAULT_BANNER_REJECTION = "محتوای بنر مورد تأیید نیست";
export const DEFAULT_REVIEW_REJECTION = "نظر مورد تأیید نیست";
export const DEFAULT_POST_REJECTION = "محتوای پست مورد تأیید نیست";

export function normalizeApprovalType(
  value?: string,
): ApprovalType | undefined {
  return APPROVAL_TYPES.includes(value as ApprovalType)
    ? (value as ApprovalType)
    : undefined;
}

export function mergeApprovalItems<T extends { createdAt: Date }>(
  groups: T[][],
): T[] {
  return groups
    .flat()
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function normalizeRejectionReason(
  reason: string | undefined,
  fallback: string,
): string {
  return reason?.trim() || fallback;
}
