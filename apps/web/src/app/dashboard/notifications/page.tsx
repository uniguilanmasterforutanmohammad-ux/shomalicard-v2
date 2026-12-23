"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Bell,
  CheckCheck,
  Loader2,
  Mail,
  MessageSquare,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PanelTabs } from "@/components/layout/panel-tabs";
import { NotificationCard } from "@/components/notifications/notification-card";
import { OutboundStatusBadge } from "@/components/notifications/outbound-status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type NotificationData,
  type OutboundMessageData,
  type Paginated,
} from "@/lib/api";
import { outboundBillingLabels } from "@/lib/notification-labels";
import { useCurrentUser } from "@/lib/use-session";
import { fa, formatToman } from "@/lib/utils";

type Tab = "notifications" | "archive" | "sms" | "email";

const tabs: Array<{ key: Tab; label: string; icon: typeof Bell }> = [
  { key: "notifications", label: "اعلان‌ها", icon: Bell },
  { key: "archive", label: "آرشیو اعلان‌ها", icon: Archive },
  { key: "sms", label: "پیامک‌ها", icon: MessageSquare },
  { key: "email", label: "ایمیل‌ها", icon: Mail },
];

export default function DashboardNotificationsPage() {
  const { user, loading: sessionLoading } = useCurrentUser();
  const [tab, setTab] = useState<Tab>("notifications");
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [messages, setMessages] = useState<OutboundMessageData[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "sms" || tab === "email") {
        const data = await apiRequest<Paginated<OutboundMessageData>>(
          `/me/notifications/messages?channel=${tab === "sms" ? "SMS" : "EMAIL"}&pageSize=50`,
        );
        setMessages(data.items);
      } else {
        const data = await apiRequest<Paginated<NotificationData>>(
          `/me/notifications?pageSize=50${tab === "archive" ? "&archived=1" : ""}`,
        );
        setNotifications(data.items);
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    if (user) {
      void load();
    }
  }, [user, load]);

  if (sessionLoading || !user) {
    return <PageLoader />;
  }

  async function markAll() {
    setBusy(true);
    try {
      await apiRequest("/me/notifications/read-all", { method: "POST" });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function markRead(item: NotificationData) {
    setBusy(true);
    try {
      await apiRequest(`/me/notifications/${item.id}/read`, {
        method: "POST",
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function archiveItem(item: NotificationData) {
    setBusy(true);
    try {
      await apiRequest(`/me/notifications/${item.id}/archive`, {
        method: "POST",
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelLayout
      variant="user"
      title="اعلان‌ها"
      subtitle="اعلان‌های درون‌سایتی، پیامک‌ها و ایمیل‌های ارسال‌شده"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <PanelTabs
        tabs={tabs}
        value={tab}
        onChange={setTab}
        trailing={
          <div className="ms-auto flex gap-1">
            {tab === "notifications" ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void markAll()}
                disabled={busy}
              >
                <CheckCheck className="size-4" />
                خواندن همه
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void load()}
              disabled={loading}
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : null}
              به‌روزرسانی
            </Button>
          </div>
        }
      />

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : tab === "sms" || tab === "email" ? (
        messages.length === 0 ? (
          <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
            {tab === "sms"
              ? "پیامکی برای شما ثبت نشده است."
              : "ایمیلی برای شما ثبت نشده است."}
          </Card>
        ) : (
          <div className="space-y-2">
            {messages.map((item) => (
              <Card key={item.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <OutboundStatusBadge status={item.status} />
                    <span className="text-xs text-muted-foreground" dir="ltr">
                      {item.recipient}
                    </span>
                    {item.subject ? (
                      <span className="text-sm font-medium">{item.subject}</span>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString("fa-IR")}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7">
                  {item.body}
                </p>
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                  <span>هزینه: {formatToman(item.price)}</span>
                  <span>
                    وضعیت کسر:{" "}
                    {outboundBillingLabels[item.billingStatus] ??
                      item.billingStatus}
                  </span>
                  {item.invoiceNumber ? (
                    <span dir="ltr">فاکتور: {item.invoiceNumber}</span>
                  ) : null}
                  {item.error ? (
                    <span className="text-destructive">{item.error}</span>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : notifications.length === 0 ? (
        <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
          {tab === "archive"
            ? "اعلان آرشیوشده‌ای ندارید."
            : "اعلان جدیدی ندارید."}
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((item) => (
            <NotificationCard
              key={item.id}
              title={item.title}
              body={item.body}
              createdAt={item.createdAt}
              unread={!item.readAt}
              link={item.link}
              actions={
                <>
                  {!item.readAt ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void markRead(item)}
                    >
                      خوانده شد
                    </Button>
                  ) : null}
                  {!item.archivedAt ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void archiveItem(item)}
                    >
                      <Archive className="size-4" />
                    </Button>
                  ) : null}
                </>
              }
            />
          ))}
        </div>
      )}

      <p className="mt-4 text-center text-[11px] text-muted-foreground">
        {fa(notifications.length + messages.length)} مورد نمایش داده شد.
      </p>
    </PanelLayout>
  );
}
