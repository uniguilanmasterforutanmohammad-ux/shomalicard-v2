"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { apiRequest, type NotificationData, type Paginated } from "@/lib/api";
import { useSession } from "@/lib/use-session";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

export function NotificationBell({ className }: { className?: string }) {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<NotificationData[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      return;
    }
    try {
      const [unread, list] = await Promise.all([
        apiRequest<{ count: number }>("/me/notifications/unread-count"),
        apiRequest<Paginated<NotificationData>>(
          "/me/notifications?pageSize=6",
        ),
      ]);
      setCount(unread.count);
      setItems(list.items);
    } catch {
      // Silent: the bell should never break the header.
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setCount(0);
      setItems([]);
      return;
    }
    void load();
    const timer = window.setInterval(() => {
      void load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [user, load]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  if (!user) {
    return null;
  }

  async function markAll() {
    setLoading(true);
    try {
      await apiRequest("/me/notifications/read-all", { method: "POST" });
      await load();
    } finally {
      setLoading(false);
    }
  }

  async function openItem(item: NotificationData) {
    if (!item.readAt) {
      try {
        await apiRequest(`/me/notifications/${item.id}/read`, {
          method: "POST",
        });
      } catch {
        // Ignore; navigation still works.
      }
    }
    setOpen(false);
    void load();
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="اعلان‌ها"
        className="relative inline-flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Bell className="size-5" strokeWidth={1.75} />
        {count > 0 ? (
          <span className="absolute -top-1 -end-1 inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-x-2 top-16 z-50 overflow-hidden rounded-2xl border border-border bg-background shadow-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-12 sm:w-[22rem]">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-sm font-semibold">اعلان‌ها</span>
            <button
              type="button"
              onClick={() => void markAll()}
              disabled={loading || count === 0}
              className="inline-flex items-center gap-1 text-xs text-brand hover:underline disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <CheckCheck className="size-3" />
              )}
              خواندن همه
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                اعلان جدیدی ندارید.
              </p>
            ) : (
              items.map((item) => {
                const content = (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">{item.title}</p>
                      {!item.readAt ? (
                        <span className="mt-1 size-2 shrink-0 rounded-full bg-brand" />
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {item.body}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString("fa-IR")}
                    </p>
                  </>
                );
                return item.link ? (
                  <Link
                    key={item.id}
                    href={item.link}
                    onClick={() => void openItem(item)}
                    className={cn(
                      "block border-b border-border/60 px-3 py-2 last:border-0 hover:bg-muted/50",
                      !item.readAt && "bg-brand/5",
                    )}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void openItem(item)}
                    className={cn(
                      "block w-full border-b border-border/60 px-3 py-2 text-start last:border-0 hover:bg-muted/50",
                      !item.readAt && "bg-brand/5",
                    )}
                  >
                    {content}
                  </button>
                );
              })
            )}
          </div>
          <Link
            href="/dashboard/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-border px-3 py-2 text-center text-xs font-medium text-brand hover:bg-muted"
          >
            مشاهده آرشیو اعلان‌ها
          </Link>
        </div>
      ) : null}
    </div>
  );
}
