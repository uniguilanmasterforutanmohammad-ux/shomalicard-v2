import { cn } from "@/lib/utils";

function initials(name: string): string {
  const trimmed = name.trim();
  if (/^\+?\d+$/.test(trimmed)) {
    return trimmed.slice(-2);
  }
  return trimmed
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("");
}

export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground",
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
