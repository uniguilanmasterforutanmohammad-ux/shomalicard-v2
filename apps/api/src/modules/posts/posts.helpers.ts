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

const URL_PATTERN =
  /(?:https?:\/\/|www\.|mailto:|tel:)[^\s<>"']+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"']*)?/gi;
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const HANDLE_PATTERN = /(^|[\s(])@[a-z0-9_]{3,}/i;
const MOBILE_PATTERN =
  /(?<![\d])(?:\+?98|0098|0)?9(?:[\s\-().]*\d){9}(?![\d])/g;
const LANDLINE_PATTERN = /(?<![\d])0\d{2,3}[\s\-().]*\d{7,8}(?![\d])/g;

function normalizeDigits(value: string): string {
  return value.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (char) => {
    const code = char.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

function cleanUrlToken(token: string): string {
  return token.replace(/[.,;:!؟،؛)\]}»]+$/g, "");
}

function normalizeUrlToken(value: string): string {
  return cleanUrlToken(value.trim().toLowerCase())
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

function canonicalPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) {
    return "";
  }
  if (digits.startsWith("0098")) {
    return `0${digits.slice(4)}`;
  }
  if (digits.startsWith("98") && digits.length >= 12) {
    return `0${digits.slice(2)}`;
  }
  return digits.startsWith("0") ? digits : `0${digits}`;
}

export function collectAllowedPostUrls(socialLinks: unknown): string[] {
  if (!socialLinks || typeof socialLinks !== "object") {
    return [];
  }
  return Object.values(socialLinks as Record<string, unknown>).filter(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0,
  );
}

export function collectAllowedPostPhones(
  phone: string | null | undefined,
  phones: unknown,
): string[] {
  const list: string[] = [];
  if (phone && phone.trim()) {
    list.push(phone);
  }
  if (Array.isArray(phones)) {
    for (const item of phones) {
      if (typeof item === "string" && item.trim()) {
        list.push(item);
      }
    }
  }
  return list;
}

export function validatePostContentLinks(input: {
  content: string;
  allowedUrls: readonly string[];
  allowedPhones: readonly string[];
}): string | null {
  const normalized = normalizeDigits(input.content);
  const allowedUrls = new Set(
    input.allowedUrls.map(normalizeUrlToken).filter(Boolean),
  );
  const allowedPhones = new Set(
    input.allowedPhones.map(canonicalPhone).filter(Boolean),
  );

  const urlMatches = normalized.match(URL_PATTERN) ?? [];
  for (const raw of urlMatches) {
    if (!allowedUrls.has(normalizeUrlToken(cleanUrlToken(raw)))) {
      return "در متن پست فقط درج لینک‌های تأییدشدهٔ همین کسب‌وکار مجاز است";
    }
  }

  const scrubbed = normalized.replace(URL_PATTERN, " ");

  if (EMAIL_PATTERN.test(scrubbed) || HANDLE_PATTERN.test(scrubbed)) {
    return "درج ایمیل یا شناسه در متن پست مجاز نیست";
  }

  const phoneMatches = [
    ...(scrubbed.match(MOBILE_PATTERN) ?? []),
    ...(scrubbed.match(LANDLINE_PATTERN) ?? []),
  ];
  for (const raw of phoneMatches) {
    if (!allowedPhones.has(canonicalPhone(raw))) {
      return "در متن پست فقط درج شماره‌های تماس تأییدشدهٔ همین کسب‌وکار مجاز است";
    }
  }

  return null;
}
