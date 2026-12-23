import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function NotificationCard({
  title,
  body,
  createdAt,
  unread,
  link,
  meta,
  actions,
  variant = "card",
}: {
  title: string;
  body: string;
  createdAt: string;
  unread?: boolean;
  link?: string | null;
  meta?: ReactNode;
  actions?: ReactNode;
  variant?: "card" | "compact";
}) {
  const date = new Date(createdAt).toLocaleString("fa-IR");

  if (variant === "compact") {
    return (
      <div className="rounded-xl border border-border px-3 py-2 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{title}</span>
          <span>{date}</span>
        </div>
        <p className="mt-1 line-clamp-3 text-xs">{body}</p>
        {meta ? (
          <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
            {meta}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Card className={cn("p-4", unread && "border-brand/40 bg-brand/5")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">{title}</p>
            {unread ? <Badge variant="brand">جدید</Badge> : null}
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
            {body}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">{date}</p>
        </div>
        {actions ? <div className="flex shrink-0 gap-1">{actions}</div> : null}
      </div>
      {link ? (
        <a
          href={link}
          className="mt-2 inline-block text-xs font-medium text-brand hover:underline"
        >
          مشاهده جزئیات
        </a>
      ) : null}
    </Card>
  );
}
