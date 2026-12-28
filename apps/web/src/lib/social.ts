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

export const SOCIAL_BOX_TONES: Record<SocialLinkKey, string> = {
  instagram: "border-[#dc2743]/25 bg-[#dc2743]/10",
  telegram: "border-[#229ed9]/25 bg-[#229ed9]/10",
  whatsapp: "border-[#25d366]/25 bg-[#25d366]/10",
  eitaa: "border-[#f58220]/25 bg-[#f58220]/10",
  bale: "border-[#00a693]/25 bg-[#00a693]/10",
  aparat: "border-[#ed145b]/25 bg-[#ed145b]/10",
  linkedin: "border-[#0a66c2]/25 bg-[#0a66c2]/10",
  youtube: "border-[#ff0000]/25 bg-[#ff0000]/10",
  website: "border-brand/25 bg-brand/10",
};
