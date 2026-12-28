import { Navigation } from "lucide-react";
import { neshanRouteUrl } from "@/lib/neshan-route";
import { cn } from "@/lib/utils";

export function NeshanRouteLink({
  latitude,
  longitude,
  label = "مسیریابی",
  className,
}: {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  label?: string;
  className?: string;
}) {
  const href = neshanRouteUrl(latitude, longitude);
  if (!href) {
    return null;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-border bg-transparent px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <Navigation className="size-4" strokeWidth={1.75} />
      {label}
    </a>
  );
}
