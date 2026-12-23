import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

export function PageLoader({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="در حال بارگذاری"
      className={cn(
        "min-h-dvh bg-background p-4 sm:p-6",
        className,
      )}
    >
      <div className="mx-auto max-w-7xl space-y-4">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="space-y-3">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
