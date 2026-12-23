import { BoostIcon } from "./boost-icon";

const BOOST_BADGE_LABELS: Record<string, string> = {
  ladder: "نردبان",
  "targeted-ladder": "نردبان هدفمند",
  "top-ad": "تبلیغات",
  "in-list-ad": "تبلیغات در لیست",
  featured: "ویژه",
};

export function boostBadgeLabel(
  slug?: string | null,
  fallback?: string | null,
) {
  return (slug ? BOOST_BADGE_LABELS[slug] : undefined) ?? fallback ?? "";
}

export function BoostBadge({
  slug,
  label,
  className,
}: {
  slug?: string | null;
  label?: string | null;
  className?: string;
}) {
  const text = boostBadgeLabel(slug, label);
  return (
    <span
      title={label ?? text}
      aria-label={label ?? text}
      className={
        className ??
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand"
      }
    >
      <BoostIcon slug={slug} className="size-3" />
      {text}
    </span>
  );
}
