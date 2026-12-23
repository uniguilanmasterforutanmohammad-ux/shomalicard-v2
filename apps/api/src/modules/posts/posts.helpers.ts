import type { BusinessPostStatus } from "../../generated/prisma/client";

export const DEFAULT_POST_SETTINGS = {
  isEnabled: true,
  autoApprove: false,
  allowImages: true,
  maxImages: 4,
  maxImageSizeKb: 2048,
  maxContentLength: 2000,
  allowComments: true,
  allowShares: true,
} as const;

export function resolvePostStatus(autoApprove: boolean): BusinessPostStatus {
  return autoApprove ? "APPROVED" : "PENDING";
}

export function isPostingAllowed(input: {
  globalEnabled: boolean;
  packagePostingEnabled: boolean;
}): boolean {
  return input.globalEnabled && input.packagePostingEnabled;
}

export function isPostPubliclyVisible(post: {
  status: BusinessPostStatus;
  deletedAt: Date | null;
}): boolean {
  return post.status === "APPROVED" && post.deletedAt === null;
}

export function parsePostImages(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (item): item is string => typeof item === "string" && item.length > 0,
  );
}

export function validatePostImages(input: {
  images: readonly string[];
  allowImages: boolean;
  maxImages: number;
}): string | null {
  if (input.images.length === 0) {
    return null;
  }
  if (!input.allowImages) {
    return "ارسال تصویر در پست‌ها غیرفعال است";
  }
  if (input.images.length > input.maxImages) {
    return `حداکثر ${input.maxImages} تصویر برای هر پست مجاز است`;
  }
  return null;
}

export function normalizePostContent(content: string): string {
  return content.trim();
}

export function validatePostContent(input: {
  content: string;
  maxLength: number;
}): string | null {
  const normalized = normalizePostContent(input.content);
  if (normalized.length === 0) {
    return "متن پست نمی‌تواند خالی باشد";
  }
  if (normalized.length > input.maxLength) {
    return `متن پست نباید بیشتر از ${input.maxLength} کاراکتر باشد`;
  }
  return null;
}
