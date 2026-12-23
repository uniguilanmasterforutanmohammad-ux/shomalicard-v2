"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  Loader2,
  MessageCircle,
  Plus,
  Ticket,
} from "lucide-react";
import { PanelLayout } from "@/components/layout/panel-layout";
import {
  ArchivedList,
  ChatPanel,
  ClosedNotice,
  Composer,
  mapMessages,
  TicketRow,
  TicketThread,
} from "@/components/support/support-ui";
import { PanelTabs } from "@/components/layout/panel-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import {
  apiRequest,
  type ChatConversationData,
  type Paginated,
  type SupportTicketDetailData,
  type SupportTicketSummaryData,
} from "@/lib/api";
import {
  ticketPriorityLabels,
  ticketStatusLabels,
  ticketStatusVariant,
} from "@/lib/support-labels";
import { useCurrentUser } from "@/lib/use-session";
import { fa } from "@/lib/utils";

type Tab = "tickets" | "chat" | "archive";

const tabs: Array<{ key: Tab; label: string; icon: typeof Ticket }> = [
  { key: "tickets", label: "تیکت‌ها", icon: Ticket },
  { key: "chat", label: "پشتیبانی آنلاین", icon: MessageCircle },
  { key: "archive", label: "آرشیو", icon: Archive },
];

export default function DashboardSupportPage() {
  const { user, loading: sessionLoading } = useCurrentUser();
  const [tab, setTab] = useState<Tab>("tickets");
  const [tickets, setTickets] = useState<SupportTicketSummaryData[]>([]);
  const [archivedTickets, setArchivedTickets] = useState<
    SupportTicketSummaryData[]
  >([]);
  const [archivedChats, setArchivedChats] = useState<ChatConversationData[]>([]);
  const [selected, setSelected] = useState<SupportTicketDetailData | null>(null);
  const [chat, setChat] = useState<ChatConversationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [reply, setReply] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [form, setForm] = useState({
    subject: "",
    category: "GENERAL",
    priority: "NORMAL",
    message: "",
  });
  const chatListRef = useRef<HTMLDivElement | null>(null);

  const loadTickets = useCallback(async () => {
    const data = await apiRequest<Paginated<SupportTicketSummaryData>>(
      "/me/support/tickets?pageSize=50",
    );
    setTickets(data.items);
  }, []);

  const loadChat = useCallback(async () => {
    const data = await apiRequest<ChatConversationData | null>(
      "/me/support/chat",
    );
    setChat(data);
  }, []);

  const loadArchive = useCallback(async () => {
    const [ticketData, chatData] = await Promise.all([
      apiRequest<Paginated<SupportTicketSummaryData>>(
        "/me/support/tickets?archived=1&pageSize=50",
      ),
      apiRequest<Paginated<ChatConversationData>>(
        "/me/support/chat/archive?pageSize=50",
      ),
    ]);
    setArchivedTickets(ticketData.items);
    setArchivedChats(chatData.items);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "tickets") {
        await loadTickets();
      } else if (tab === "chat") {
        await loadChat();
      } else {
        await loadArchive();
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tab, loadTickets, loadChat, loadArchive]);

  useEffect(() => {
    if (user) {
      void load();
    }
  }, [user, load]);

  useEffect(() => {
    if (tab !== "chat" || !chat) {
      return;
    }
    const timer = window.setInterval(() => {
      void loadChat();
    }, 8_000);
    return () => window.clearInterval(timer);
  }, [tab, chat, loadChat]);

  useEffect(() => {
    if (chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [chat?.messages.length]);

  if (sessionLoading || !user) {
    return <PageLoader />;
  }

  async function createTicket() {
    setBusy(true);
    setError("");
    try {
      const created = await apiRequest<SupportTicketDetailData>(
        "/me/support/tickets",
        { method: "POST", body: JSON.stringify(form) },
      );
      setForm({
        subject: "",
        category: "GENERAL",
        priority: "NORMAL",
        message: "",
      });
      setShowNew(false);
      setSelected(created);
      await loadTickets();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function openTicket(id: string) {
    setBusy(true);
    setError("");
    try {
      const detail = await apiRequest<SupportTicketDetailData>(
        `/me/support/tickets/${id}`,
      );
      setSelected(detail);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) {
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/me/support/tickets/${selected.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: reply }),
      });
      setReply("");
      await openTicket(selected.id);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function archiveTicket(id: string) {
    setBusy(true);
    try {
      await apiRequest(`/me/support/tickets/${id}/archive`, {
        method: "POST",
      });
      await loadTickets();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function startChat() {
    setBusy(true);
    try {
      const data = await apiRequest<ChatConversationData>("/me/support/chat", {
        method: "POST",
        body: JSON.stringify(chatInput.trim() ? { message: chatInput } : {}),
      });
      setChat(data);
      setChatInput("");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendChat() {
    if (!chat) {
      await startChat();
      return;
    }
    if (!chatInput.trim()) {
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/me/support/chat/${chat.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: chatInput }),
      });
      setChatInput("");
      await loadChat();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelLayout
      variant="user"
      title="پشتیبانی"
      subtitle="تیکت، گفتگوی آنلاین و آرشیو مکالمات"
      userName={user.fullName}
      roleLabel="کاربر"
    >
      <PanelTabs
        tabs={tabs}
        value={tab}
        onChange={(key) => {
          setTab(key);
          setSelected(null);
        }}
        trailing={
          tab === "tickets" ? (
            <Button
              size="sm"
              className="ms-auto"
              onClick={() => setShowNew((value) => !value)}
            >
              <Plus className="size-4" />
              تیکت جدید
            </Button>
          ) : null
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
      ) : tab === "tickets" ? (
        <div className="space-y-4">
          {showNew ? (
            <Card className="space-y-3 p-4">
              <div>
                <Label htmlFor="ticket-subject">موضوع</Label>
                <Input
                  id="ticket-subject"
                  value={form.subject}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      subject: event.target.value,
                    }))
                  }
                  placeholder="موضوع تیکت"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="ticket-category">دسته</Label>
                  <Select
                    id="ticket-category"
                    value={form.category}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        category: event.target.value,
                      }))
                    }
                  >
                    <option value="GENERAL">عمومی</option>
                    <option value="BILLING">مالی و کیف پول</option>
                    <option value="INQUIRY">استعلام</option>
                    <option value="BUSINESS">کسب‌وکار</option>
                    <option value="TECHNICAL">فنی</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="ticket-priority">اولویت</Label>
                  <Select
                    id="ticket-priority"
                    value={form.priority}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        priority: event.target.value,
                      }))
                    }
                  >
                    <option value="LOW">کم</option>
                    <option value="NORMAL">عادی</option>
                    <option value="HIGH">بالا</option>
                    <option value="URGENT">فوری</option>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="ticket-message">متن تیکت</Label>
                <Textarea
                  id="ticket-message"
                  value={form.message}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      message: event.target.value,
                    }))
                  }
                  placeholder="مشکل یا سوال خود را کامل توضیح دهید."
                />
              </div>
              <Button
                onClick={() => void createTicket()}
                disabled={busy || !form.subject.trim() || !form.message.trim()}
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                ثبت تیکت
              </Button>
            </Card>
          ) : null}

          {selected ? (
            <TicketThread
              subject={selected.subject}
              subtitle={new Date(selected.createdAt).toLocaleString("fa-IR")}
              status={selected.status}
              onClose={() => setSelected(null)}
              messages={mapMessages(selected.messages)}
              mineRole="USER"
              authorLabel={(role) => (role === "ADMIN" ? "پشتیبانی" : "شما")}
              footer={
                selected.status !== "CLOSED" ? (
                  <Composer
                    value={reply}
                    onChange={setReply}
                    onSubmit={() => void sendReply()}
                    placeholder="پاسخ شما..."
                    disabled={busy || !reply.trim()}
                    className="mt-3"
                  />
                ) : (
                  <ClosedNotice
                    text="این تیکت بسته شده است."
                    actions={
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void archiveTicket(selected.id)}
                      >
                        آرشیو
                      </Button>
                    }
                  />
                )
              }
            />
          ) : null}

          {tickets.length === 0 ? (
            <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
              تیکتی ثبت نشده است.
            </Card>
          ) : (
            <div className="space-y-2">
              {tickets.map((item) => (
                <TicketRow
                  key={item.id}
                  subject={item.subject}
                  subtitle={
                    <>
                      {fa(item.messageCount)} پیام · آخرین فعالیت{" "}
                      {new Date(item.lastMessageAt).toLocaleString("fa-IR")}
                    </>
                  }
                  trailing={
                    <>
                      <Badge variant="outline">
                        {ticketPriorityLabels[item.priority] ?? item.priority}
                      </Badge>
                      <Badge
                        variant={ticketStatusVariant[item.status] ?? "default"}
                      >
                        {ticketStatusLabels[item.status] ?? item.status}
                      </Badge>
                    </>
                  }
                  onSelect={() => void openTicket(item.id)}
                />
              ))}
            </div>
          )}
        </div>
      ) : tab === "chat" ? (
        <ChatPanel
          listRef={chatListRef}
          mineRole="USER"
          messages={mapMessages(chat?.messages ?? [])}
          emptyText="پیامی رد و بدل نشده است."
          header={
            <>
              <div>
                <p className="text-sm font-semibold">گفتگوی آنلاین</p>
                <p className="text-[11px] text-muted-foreground">
                  {chat
                    ? chat.status === "OPEN"
                      ? "گفتگو باز است"
                      : "گفتگو بسته شده است"
                    : "گفتگوی فعالی ندارید"}
                </p>
              </div>
              {!chat ? (
                <Button
                  size="sm"
                  onClick={() => void startChat()}
                  disabled={busy}
                >
                  شروع گفتگو
                </Button>
              ) : null}
            </>
          }
          footer={
            chat?.status === "CLOSED" ? (
              <p className="border-t border-border px-4 py-3 text-center text-xs text-muted-foreground">
                این گفتگو توسط پشتیبانی بسته شده است.
              </p>
            ) : (
              <Composer
                value={chatInput}
                onChange={setChatInput}
                onSubmit={() => void sendChat()}
                placeholder="پیام شما..."
                disabled={busy || !chatInput.trim()}
                pending={busy}
                className="border-t border-border p-3"
              />
            )
          }
        />
      ) : (
        <div className="space-y-6">
          <ArchivedList
            title="تیکت‌های آرشیوشده"
            emptyText="تیکت آرشیوشده‌ای ندارید."
            items={archivedTickets.map((item) => ({
              id: item.id,
              title: item.subject,
              meta: new Date(item.lastMessageAt).toLocaleString("fa-IR"),
            }))}
          />
          <ArchivedList
            title="گفتگوهای آرشیوشده"
            emptyText="گفتگوی آرشیوشده‌ای ندارید."
            items={archivedChats.map((item) => ({
              id: item.id,
              title: item.subject || "گفتگوی پشتیبانی",
              meta: new Date(item.lastMessageAt).toLocaleString("fa-IR"),
            }))}
          />
        </div>
      )}
    </PanelLayout>
  );
}
