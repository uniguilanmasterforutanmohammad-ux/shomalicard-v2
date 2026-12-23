import type { SocialLinks } from "./api";

export type SocialLinkKey = keyof SocialLinks;

export interface SocialLinkItem {
  key: SocialLinkKey;
  label: string;
  url: string;
}

const META: Array<{ key: SocialLinkKey; label: string }> = [
  { key: "instagram", label: "اینستاگرام" },
  { key: "telegram", label: "تلگرام" },
  { key: "whatsapp", label: "واتس‌اپ" },
  { key: "eitaa", label: "ایتا" },
  { key: "bale", label: "بله" },
  { key: "aparat", label: "آپارات" },
  { key: "linkedin", label: "لینکدین" },
  { key: "youtube", label: "یوتیوب" },
  { key: "website", label: "وب‌سایت" },
];

export function socialLinkList(links?: SocialLinks | null): SocialLinkItem[] {
  if (!links) {
    return [];
  }
  return META.flatMap((meta) => {
    const url = links[meta.key];
    return url ? [{ ...meta, url }] : [];
  });
}
