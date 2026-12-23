import {
  BadgePercent,
  Megaphone,
  Star,
  Target,
  TrendingUp,
} from "lucide-react";

export function BoostIcon({
  slug,
  className,
  strokeWidth = 1.75,
}: {
  slug?: string | null;
  className?: string;
  strokeWidth?: number;
}) {
  switch (slug) {
    case "targeted-ladder":
      return <Target className={className} strokeWidth={strokeWidth} />;
    case "top-ad":
      return <Megaphone className={className} strokeWidth={strokeWidth} />;
    case "in-list-ad":
      return <BadgePercent className={className} strokeWidth={strokeWidth} />;
    case "featured":
      return <Star className={className} strokeWidth={strokeWidth} />;
    case "ladder":
    default:
      return <TrendingUp className={className} strokeWidth={strokeWidth} />;
  }
}
