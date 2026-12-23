import {
  Camera,
  Globe,
  MessageCircle,
  Play,
  Send,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { SocialLinkKey } from "@/lib/social";
import { cn } from "@/lib/utils";

const SOCIAL_STYLES: Record<
  SocialLinkKey,
  { icon?: LucideIcon; glyph?: string; tone: string }
> = {
  instagram: {
    icon: Camera,
    tone: "bg-[linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)] text-white",
  },
  telegram: { icon: Send, tone: "bg-[#229ed9] text-white" },
  whatsapp: { icon: MessageCircle, tone: "bg-[#25d366] text-white" },
  eitaa: { glyph: "ای", tone: "bg-[#f58220] text-white" },
  bale: { glyph: "ب", tone: "bg-[#00a693] text-white" },
  aparat: { icon: Play, tone: "bg-[#ed145b] text-white" },
  linkedin: { glyph: "in", tone: "bg-[#0a66c2] text-white" },
  youtube: { icon: Video, tone: "bg-[#ff0000] text-white" },
  website: { icon: Globe, tone: "bg-brand text-primary-foreground" },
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
  const { icon: Icon, glyph, tone } = SOCIAL_STYLES[name];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-full",
        tone,
        className,
      )}
    >
      {glyph ? (
        <span className="text-[10px] font-bold leading-none">{glyph}</span>
      ) : Icon ? (
        <Icon
          className={cn("size-3.5", iconClassName)}
          strokeWidth={2}
        />
      ) : null}
    </span>
  );
}
