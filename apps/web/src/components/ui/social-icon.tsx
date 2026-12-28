import type { ComponentType } from "react";
import { Globe } from "lucide-react";
import {
  SocialBaleMono,
  SocialEitaMono,
  VodAparatMono,
} from "@persianlabs/icons/react";
import type { SocialLinkKey } from "@/lib/social";
import { cn } from "@/lib/utils";
import {
  InstagramIcon,
  LinkedInIcon,
  TelegramIcon,
  WhatsAppIcon,
  YouTubeIcon,
} from "./social-brands";

const SOCIAL_STYLES: Record<
  SocialLinkKey,
  { glyph: ComponentType<{ className?: string }>; tone: string }
> = {
  instagram: {
    glyph: InstagramIcon,
    tone: "bg-[linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)] text-white",
  },
  telegram: { glyph: TelegramIcon, tone: "bg-[#229ed9] text-white" },
  whatsapp: { glyph: WhatsAppIcon, tone: "bg-[#25d366] text-white" },
  eitaa: { glyph: SocialEitaMono, tone: "bg-[#f58220] text-white" },
  bale: { glyph: SocialBaleMono, tone: "bg-[#00a693] text-white" },
  aparat: { glyph: VodAparatMono, tone: "bg-[#ed145b] text-white" },
  linkedin: { glyph: LinkedInIcon, tone: "bg-[#0a66c2] text-white" },
  youtube: { glyph: YouTubeIcon, tone: "bg-[#ff0000] text-white" },
  website: { glyph: Globe, tone: "bg-brand text-primary-foreground" },
};

export function SocialIcon({
  name,
  className,
  iconClassName,
}: {
  name: SocialLinkKey;
  className?: string;
  iconClassName?: string;
}) {
  const { glyph: Glyph, tone } = SOCIAL_STYLES[name];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full",
        tone,
        className,
      )}
    >
      <Glyph className={cn("size-3.5", iconClassName)} />
    </span>
  );
}

export function SocialSquareIcon({
  name,
  className,
  iconClassName,
}: {
  name: SocialLinkKey;
  className?: string;
  iconClassName?: string;
}) {
  const { glyph: Glyph, tone } = SOCIAL_STYLES[name];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        tone,
        className,
      )}
    >
      <Glyph className={cn("size-6", iconClassName)} />
    </span>
  );
}
