"use client";

import type { ReactNode, RefObject } from "react";
import { Loader2, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { ticketStatusLabels, ticketStatusVariant } from "@/lib/support-labels";
import { cn } from "@/lib/utils";

export interface ThreadMessage {
  id: string;
  body: string;
  role: string;
  createdAt: string;
}

export function mapMessages(
  items: Array<{
    id: string;
    body: string;
    createdAt: string;
    authorRole?: string;
    senderRole?: string;
  }>,
): ThreadMessage[] {
  return items.map((item) => ({
    id: item.id,
    body: item.body,
    createdAt: item.createdAt,
    role: item.authorRole ?? item.senderRole ?? "SYSTEM",
  }));
}

export function MessageBubble({
  body,
  mine,
  time,
  author,
  className,
}: {
  body: string;
  mine: boolean;
  time: string;
  author?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl px-3 py-2 text-sm leading-7",
        mine ? "ms-auto bg-brand text-brand-foreground" : "bg-background ring-1 ring-border",
        className,
      )}
    >
      <p className="whitespace-pre-wrap">{body}</p>
      <p
        className={cn(
          "mt-1 text-[10px]",
          mine ? "text-white/70" : "text-muted-foreground",
        )}
      >
        {author ? `${author} · ` : ""}
        {time}
      </p>
    </div>
  );
}

export function TicketRow({
  subject,
  subtitle,
  trailing,
  onSelect,
}: {
  subject: string;
  subtitle: ReactNode;
  trailing: ReactNode;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background p-4 text-start hover:bg-muted/40"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{subject}</p>
        <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">{trailing}</div>
    </button>
  );
}

export function ArchivedList({
  title,
  emptyText,
  items,
  onSelect,
}: {
  title: string;
  emptyText: string;
  items: Array<{ id: string; title: string; meta: ReactNode }>;
  onSelect?: (id: string) => void;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {items.length === 0 ? (
        <Card className="px-4 py-6 text-center text-xs text-muted-foreground">
          {emptyText}
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border p-3"
            >
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.meta}</p>
              </div>
              {onSelect ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onSelect(item.id)}
                >
                  مشاهده
                </Button>
              ) : (
                <Badge variant="default">آرشیو</Badge>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Composer({
  value,
  onChange,
  onSubmit,
  placeholder,
  disabled,
  pending,
  className,
  actions,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  disabled?: boolean;
  pending?: boolean;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <div className={cn("flex items-end gap-2", className)}>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={2}
        placeholder={placeholder}
        className="min-h-12"
      />
      <Button onClick={onSubmit} disabled={disabled}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Send className="size-4" />
        )}
      </Button>
      {actions}
    </div>
  );
}

export function ClosedNotice({
  text,
  actions,
}: {
  text: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mt-3 flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      {text}
      {actions}
    </div>
  );
}

export function TicketThread({
  subject,
  subtitle,
  status,
  onClose,
  messages,
  mineRole,
  authorLabel,
  footer,
}: {
  subject: string;
  subtitle: ReactNode;
  status: string;
  onClose: () => void;
  messages: ThreadMessage[];
  mineRole: string;
  authorLabel: (role: string) => string;
  footer: ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{subject}</p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={ticketStatusVariant[status] ?? "default"}>
            {ticketStatusLabels[status] ?? status}
          </Badge>
          <Button size="sm" variant="ghost" onClick={onClose}>
            بستن
          </Button>
        </div>
      </div>
      <div className="max-h-80 space-y-2 overflow-y-auto rounded-xl bg-muted/30 p-3">
        {messages.map((item) => (
          <MessageBubble
            key={item.id}
            body={item.body}
            mine={item.role === mineRole}
            author={authorLabel(item.role)}
            time={new Date(item.createdAt).toLocaleString("fa-IR")}
            className="max-w-[85%]"
          />
        ))}
      </div>
      {footer}
    </Card>
  );
}

export function ChatPanel({
  header,
  headerClassName,
  messages,
  mineRole,
  emptyText,
  footer,
  listRef,
}: {
  header: ReactNode;
  headerClassName?: string;
  messages: ThreadMessage[];
  mineRole: string;
  emptyText?: string;
  footer?: ReactNode;
  listRef?: RefObject<HTMLDivElement | null>;
}) {
  return (
    <Card className="flex h-[65dvh] min-h-[22rem] flex-col overflow-hidden lg:h-[30rem]">
      <div
        className={cn(
          "flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2",
          headerClassName,
        )}
      >
        {header}
      </div>
      <div
        ref={listRef}
        className="flex-1 space-y-2 overflow-y-auto bg-muted/20 p-4"
      >
        {messages.length === 0 ? (
          emptyText ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              {emptyText}
            </p>
          ) : null
        ) : (
          messages.map((item) => (
            <MessageBubble
              key={item.id}
              body={item.body}
              mine={item.role === mineRole}
              time={new Date(item.createdAt).toLocaleTimeString("fa-IR")}
              className="max-w-[80%]"
            />
          ))
        )}
      </div>
      {footer}
    </Card>
  );
}
