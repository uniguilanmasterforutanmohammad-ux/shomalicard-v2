import { Star } from "lucide-react";
import { cn, fa } from "@/lib/utils";

export function StarRating({
  value,
  size = "sm",
  showValue = false,
  className,
}: {
  value: number;
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
  className?: string;
}) {
  const sizeClass =
    size === "sm" ? "size-3.5" : size === "md" ? "size-4" : "size-5";
  const rounded = Math.round(value);

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={`امتیاز ${fa(value.toFixed(1))} از ۵`}
    >
      {[1, 2, 3, 4, 5].map((index) => (
        <Star
          key={index}
          className={cn(
            sizeClass,
            index <= rounded
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/40",
          )}
          strokeWidth={1.5}
        />
      ))}
      {showValue ? (
        <span className="ms-1 text-xs text-muted-foreground">
          {fa(value.toFixed(1))}
        </span>
      ) : null}
    </span>
  );
}
