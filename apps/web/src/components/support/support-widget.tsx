"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2, MessageCircle, Send, X } from "lucide-react";
import {
  apiRequest,
  type ChatConversationData,
} from "@/lib/api";
import { useSession } from "@/lib/use-session";
import { cn } from "@/lib/utils";

const POLL_MS = 8_000;

export function SupportWidget() {
  const pathname = usePathname();
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] =
    useState<ChatConversationData | null>(null);
  const [unread, setUnread] = useState(0);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);

  const loadConversation = useCallback(async () => {
    try {
      const data = await apiRequest<ChatConversationData | null>(
        "/me/support/chat",
      );
      setConversation(data);
      setUnread(0);
    } catch {
      // Ignore polling errors.
    }
  }, []);

  const loadUnread = useCallback(async () => {
    if (!user || user.role === "ADMIN") {
      return;
    }
    try {
      const data = await apiRequest<{ count: number }>(
        "/me/support/chat/unread-count",
      );
      setUnread(data.count);
    } catch {
      // Ignore.
    }
  }, [user]);

  useEffect(() => {
    if (!user || user.role === "ADMIN") {
      return;
    }
    void loadUnread();
    const timer = window.setInterval(() => {
      void loadUnread();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [user, loadUnread]);

  useEffect(() => {
    if (!open) {
      return;
    }
    void loadConversation();
    const timer = window.setInterval(() => {
      void loadConversation();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [open, loadConversation]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [conversation?.messages.length, open]);

  if (!user || user.role === "ADMIN") {
    return null;
  }

  async function startConversation() {
    const text = message.trim();
    setSending(true);
    setError("");
    try {
      const data = await apiRequest<ChatConversationData>("/me/support/chat", {
        method: "POST",
        body: JSON.stringify(text ? { message: text } : {}),
      });
      setConversation(data);
      setMessage("");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function sendMessage() {
    if (!conversation) {
      await startConversation();
      return;
    }
    const text = message.trim();
    if (!text) {
      return;
    }
    setSending(true);
    setError("");
    try {
      await apiRequest(`/me/support/chat/${conversation.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: text }),
      });
      setMessage("");
      await loadConversation();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSending(false);
    }
  }

  const closed = conversation?.status === "CLOSED";
  const hasDirectoryFooter =
    pathname === "/businesses" || pathname === "/business-cards";
  const hasPanelBottomNav =
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/business" ||
    pathname.startsWith("/business/") ||
    pathname === "/my" ||
    pathname.startsWith("/my/") ||
    pathname === "/store" ||
    pathname.startsWith("/store/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/");
  const isAuthPage =
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/register" ||
    pathname.startsWith("/register/");
  const hasPublicBottomNav = !hasPanelBottomNav && !isAuthPage;
  const hasBottomNav = hasPanelBottomNav || hasPublicBottomNav;
  const buttonBottom = hasDirectoryFooter
    ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] lg:bottom-14"
    : hasBottomNav
      ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] lg:bottom-5"
      : "bottom-5";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="پشتیبانی آنلاین"
        className={cn(
          "fixed left-5 z-50 inline-flex size-14 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-lg transition-transform hover:scale-105",
          buttonBottom,
        )}
      >
        {open ? (
          <X className="size-6" />
        ) : (
          <MessageCircle className="size-6" />
        )}
        {!open && unread > 0 ? (
          <span className="absolute -top-1 -end-1 inline-flex min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className={cn(
            "fixed left-4 z-50 flex w-[min(92vw,22rem)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl sm:left-5",
            hasPanelBottomNav
              ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] h-[min(calc(100dvh-9rem),28rem)] lg:bottom-24 lg:h-[min(75dvh,28rem)]"
              : hasDirectoryFooter
                ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] h-[min(calc(100dvh-9rem),28rem)] lg:bottom-28 lg:h-[min(75dvh,28rem)]"
                : hasPublicBottomNav
                  ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] h-[min(calc(100dvh-9rem),28rem)] lg:bottom-24 lg:h-[min(75dvh,28rem)]"
                  : "bottom-24 h-[min(75dvh,28rem)]",
          )}
        >
          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2">
            <div>
              <p className="text-sm font-semibold">پشتیبانی آنلاین</p>
              <p className="text-[10px] text-muted-foreground">
                پاسخ‌گویی در ساعات کاری
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="بستن"
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div
            ref={listRef}
            className="flex-1 space-y-2 overflow-y-auto bg-muted/20 p-3"
          >
            {!conversation ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                برای شروع گفتگو پیام خود را بنویسید.
              </p>
            ) : conversation.messages.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                گفتگو ایجاد شد؛ اولین پیام را بفرستید.
              </p>
            ) : (
              conversation.messages.map((item) => {
                const mine = item.senderRole === "USER";
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-6",
                      mine
                        ? "ms-auto bg-brand text-brand-foreground"
                        : "bg-background text-foreground ring-1 ring-border",
                    )}
                  >
                    <p className="whitespace-pre-wrap">{item.body}</p>
                    <p
                      className={cn(
                        "mt-1 text-[9px]",
                        mine ? "text-white/70" : "text-muted-foreground",
                      )}
                    >
                      {new Date(item.createdAt).toLocaleTimeString("fa-IR")}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {error ? (
            <p className="border-t border-border px-3 py-1 text-[10px] text-destructive">
              {error}
            </p>
          ) : null}

          {closed ? (
            <p className="border-t border-border px-3 py-3 text-center text-xs text-muted-foreground">
              این گفتگو توسط پشتیبانی بسته شده است.
            </p>
          ) : (
            <div className="flex items-end gap-2 border-t border-border p-2">
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                rows={2}
                placeholder="پیام شما..."
                className="min-h-10 flex-1 resize-none rounded-xl border border-border bg-background px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-brand/30"
              />
              <button
                type="button"
                onClick={() => void sendMessage()}
                disabled={sending || !message.trim()}
                className="inline-flex size-10 items-center justify-center rounded-xl bg-brand text-brand-foreground disabled:opacity-50"
                aria-label="ارسال"
              >
                {sending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </>
  );
}
