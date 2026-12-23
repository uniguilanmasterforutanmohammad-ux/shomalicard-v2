"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Ticket,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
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
import { Input } from "@/components/ui/input";
import {
  apiRequest,
  type ChatMessageData,
  type ChatConversationData,
  type Paginated,
  type SupportTicketDetailData,
  type SupportTicketSummaryData,
} from "@/lib/api";
import { ticketStatusLabels, ticketStatusVariant } from "@/lib/support-labels";
import { cn, fa } from "@/lib/utils";

type Tab = "tickets" | "chats" | "archive";

const tabs: Array<{ key: Tab; label: string; icon: typeof Ticket }> = [
  { key: "tickets", label: "تیکت‌ها", icon: Ticket },
  { key: "chats", label: "گفتگوهای آنلاین", icon: MessageCircle },
  { key: "archive", label: "آرشیو", icon: Archive },
];

function mergeChatMessages(
  existing: ChatMessageData[],
  incoming: ChatMessageData[],
): ChatMessageData[] {
  const byId = new Map<string, ChatMessageData>();
  for (const message of existing) {
    byId.set(message.id, message);
  }
  for (const message of incoming) {
    byId.set(message.id, message);
  }
  return Array.from(byId.values()).sort(
    (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
}

function AdminSupport() {
  const [tab, setTab] = useState<Tab>("tickets");
  const [tickets, setTickets] = useState<SupportTicketSummaryData[]>([]);
  const [chats, setChats] = useState<ChatConversationData[]>([]);
  const [archivedTickets, setArchivedTickets] = useState<
    SupportTicketSummaryData[]
  >([]);
  const [archivedChats, setArchivedChats] = useState<ChatConversationData[]>([]);
  const [selectedTicket, setSelectedTicket] =
    useState<SupportTicketDetailData | null>(null);
  const [selectedChat, setSelectedChat] =
    useState<ChatConversationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [pendingChatMessages, setPendingChatMessages] = useState<
    Array<{ conversationId: string; message: ChatMessageData }>
  >([]);
  const chatListRef = useRef<HTMLDivElement | null>(null);
  const selectedChatIdRef = useRef<string | undefined>(undefined);
  const selectedChatId = selectedChat?.id;

  useEffect(() => {
    selectedChatIdRef.current = selectedChatId;
  }, [selectedChatId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "tickets") {
        const data = await apiRequest<Paginated<SupportTicketSummaryData>>(
          "/admin/support/tickets?pageSize=50",
        );
        setTickets(data.items);
      } else if (tab === "chats") {
        const data = await apiRequest<Paginated<ChatConversationData>>(
          "/admin/support/chats?pageSize=50",
        );
        setChats(data.items);
      } else {
        const term = search.trim()
          ? `&search=${encodeURIComponent(search.trim())}`
          : "";
        const [ticketData, chatData] = await Promise.all([
          apiRequest<Paginated<SupportTicketSummaryData>>(
            `/admin/support/tickets?archived=1&pageSize=50${term}`,
          ),
          apiRequest<Paginated<ChatConversationData>>(
            `/admin/support/chats?archived=1&pageSize=50${term}`,
          ),
        ]);
        setArchivedTickets(ticketData.items);
        setArchivedChats(chatData.items);
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tab, search]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (tab !== "chats" || !selectedChatId) {
      return;
    }
    const timer = window.setInterval(() => {
      void openChat(selectedChatId, true);
    }, 8_000);
    return () => window.clearInterval(timer);
  }, [tab, selectedChatId]);

  useEffect(() => {
    if (chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [selectedChat?.messages.length, pendingChatMessages.length]);

  async function openTicket(id: string) {
    setBusy(true);
    try {
      const detail = await apiRequest<SupportTicketDetailData>(
        `/admin/support/tickets/${id}`,
      );
      setSelectedTicket(detail);
      setSelectedChat(null);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function openChat(id: string, background = false) {
    try {
      const detail = await apiRequest<ChatConversationData>(
        `/admin/support/chats/${id}`,
      );
      setSelectedChat((current) => {
        if (background && current?.id !== detail.id) {
          return current;
        }
        if (current && current.id === detail.id) {
          return {
            ...detail,
            messages: mergeChatMessages(current.messages, detail.messages),
          };
        }
        return detail;
      });
      setSelectedTicket(null);
    } catch (caught) {
      setError((caught as Error).message);
    }
  }

  async function replyTicket() {
    if (!selectedTicket || !reply.trim()) {
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/admin/support/tickets/${selectedTicket.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: reply }),
      });
      setReply("");
      await openTicket(selectedTicket.id);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function closeTicket(id: string) {
    setBusy(true);
    try {
      await apiRequest(`/admin/support/tickets/${id}/close`, {
        method: "POST",
      });
      await openTicket(id);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function archiveTicket(id: string) {
    setBusy(true);
    try {
      await apiRequest(`/admin/support/tickets/${id}/archive`, {
        method: "POST",
      });
      setSelectedTicket(null);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendChat() {
    if (!selectedChat || !chatInput.trim()) {
      return;
    }
    const conversationId = selectedChat.id;
    const body = chatInput.trim();
    const tempId = `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const optimistic: ChatMessageData = {
      id: tempId,
      senderId: null,
      senderRole: "ADMIN",
      body,
      createdAt: new Date().toISOString(),
    };
    setError("");
    setChatInput("");
    setPendingChatMessages((current) => [
      ...current,
      { conversationId, message: optimistic },
    ]);
    try {
      const created = await apiRequest<ChatMessageData>(
        `/admin/support/chats/${conversationId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ body }),
        },
      );
      setPendingChatMessages((current) =>
        current.filter((item) => item.message.id !== tempId),
      );
      setSelectedChat((current) => {
        if (!current || current.id !== conversationId) {
          return current;
        }
        if (current.messages.some((message) => message.id === created.id)) {
          return current;
        }
        return {
          ...current,
          messages: [...current.messages, created],
          lastMessageAt: created.createdAt ?? current.lastMessageAt,
        };
      });
      setChats((current) =>
        current.map((item) =>
          item.id === conversationId
            ? {
                ...item,
                lastMessageAt: created.createdAt ?? item.lastMessageAt,
                messages: [created],
              }
            : item,
        ),
      );
    } catch (caught) {
      setPendingChatMessages((current) =>
        current.filter((item) => item.message.id !== tempId),
      );
      setError((caught as Error).message);
      if (selectedChatIdRef.current === conversationId) {
        setChatInput((current) => current || body);
      }
    }
  }

  async function closeChat(id: string) {
    setBusy(true);
    try {
      await apiRequest(`/admin/support/chats/${id}/close`, { method: "POST" });
      await openChat(id);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function archiveChat(id: string) {
    setBusy(true);
    try {
      await apiRequest(`/admin/support/chats/${id}/archive`, {
        method: "POST",
      });
      setSelectedChat(null);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="پشتیبانی"
      subtitle="مدیریت تیکت‌ها و گفتگوهای آنلاین"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <PanelTabs
        tabs={tabs}
        value={tab}
        onChange={(key) => {
          setTab(key);
          setSelectedTicket(null);
          setSelectedChat(null);
        }}
        trailing={
          <Button
            size="sm"
            variant="ghost"
            className="ms-auto"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            به‌روزرسانی
          </Button>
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
          {selectedTicket ? (
            <TicketThread
              subject={selectedTicket.subject}
              subtitle={
                <>
                  {selectedTicket.user.fullName} ·{" "}
                  <span dir="ltr">{selectedTicket.user.phone ?? "—"}</span>
                </>
              }
              status={selectedTicket.status}
              onClose={() => setSelectedTicket(null)}
              messages={mapMessages(selectedTicket.messages)}
              mineRole="ADMIN"
              authorLabel={(role) => (role === "ADMIN" ? "پشتیبانی" : "کاربر")}
              footer={
                selectedTicket.status !== "CLOSED" ? (
                  <Composer
                    value={reply}
                    onChange={setReply}
                    onSubmit={() => void replyTicket()}
                    placeholder="پاسخ به کاربر..."
                    disabled={busy || !reply.trim()}
                    className="mt-3"
                    actions={
                      <Button
                        variant="outline"
                        onClick={() => void closeTicket(selectedTicket.id)}
                        disabled={busy}
                      >
                        <CheckCircle2 className="size-4" />
                        بستن تیکت
                      </Button>
                    }
                  />
                ) : (
                  <ClosedNotice
                    text="این تیکت بسته شده است."
                    actions={
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void archiveTicket(selectedTicket.id)}
                      >
                        <Archive className="size-4" />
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
                      {item.user?.fullName} ·{" "}
                      <span dir="ltr">{item.user?.phone ?? "—"}</span> ·{" "}
                      {fa(item.messageCount)} پیام
                    </>
                  }
                  trailing={
                    <>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(item.lastMessageAt).toLocaleString("fa-IR")}
                      </span>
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
      ) : tab === "chats" ? (
        <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
          <div className="space-y-2">
            {chats.length === 0 ? (
              <Card className="px-3 py-8 text-center text-xs text-muted-foreground">
                گفتگویی وجود ندارد.
              </Card>
            ) : (
              chats.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void openChat(item.id)}
                  className={cn(
                    "w-full rounded-xl border p-3 text-start hover:bg-muted/40",
                    selectedChat?.id === item.id
                      ? "border-brand bg-brand/5"
                      : "border-border",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{item.user.fullName}</p>
                    {item.unreadForAdmin > 0 ? (
                      <Badge variant="danger">{fa(item.unreadForAdmin)}</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                    {item.messages[0]?.body ?? "بدون پیام"}
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {new Date(item.lastMessageAt).toLocaleString("fa-IR")}
                  </p>
                </button>
              ))
            )}
          </div>
          {selectedChat ? (
            <ChatPanel
              listRef={chatListRef}
              mineRole="ADMIN"
              headerClassName="flex-wrap gap-2"
              messages={mapMessages([
                ...selectedChat.messages,
                ...pendingChatMessages
                  .filter((item) => item.conversationId === selectedChat.id)
                  .map((item) => item.message),
              ])}
              header={
                <>
                  <div>
                    <p className="text-sm font-semibold">
                      {selectedChat.user.fullName}
                    </p>
                    <p className="text-[11px] text-muted-foreground" dir="ltr">
                      {selectedChat.user.phone ?? selectedChat.user.email ?? ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        selectedChat.status === "OPEN" ? "success" : "default"
                      }
                    >
                      {selectedChat.status === "OPEN" ? "باز" : "بسته"}
                    </Badge>
                    {selectedChat.status === "OPEN" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void closeChat(selectedChat.id)}
                        disabled={busy}
                      >
                        بستن گفتگو
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void archiveChat(selectedChat.id)}
                        disabled={busy}
                      >
                        آرشیو
                      </Button>
                    )}
                  </div>
                </>
              }
              footer={
                selectedChat.status === "OPEN" ? (
                  <Composer
                    value={chatInput}
                    onChange={setChatInput}
                    onSubmit={() => void sendChat()}
                    placeholder="پاسخ به کاربر..."
                    disabled={busy || !chatInput.trim()}
                    className="border-t border-border p-3"
                  />
                ) : null
              }
            />
          ) : (
            <Card className="flex h-[65dvh] min-h-[22rem] flex-col overflow-hidden lg:h-[30rem]">
              <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
                یک گفتگو را انتخاب کنید.
              </p>
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1">
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    setSearch(searchInput.trim());
                  }
                }}
                placeholder="جستجو بر اساس نام، شماره تماس یا کد ملی"
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setSearch(searchInput.trim())}
              disabled={loading}
            >
              جستجو
            </Button>
            {search ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                }}
              >
                پاک‌کردن
              </Button>
            ) : null}
          </div>
          <ArchivedList
            title="تیکت‌های آرشیوشده"
            emptyText="تیکت آرشیوشده‌ای وجود ندارد."
            items={archivedTickets.map((item) => ({
              id: item.id,
              title: item.subject,
              meta: (
                <>
                  {item.user?.fullName} ·{" "}
                  {new Date(item.lastMessageAt).toLocaleString("fa-IR")}
                </>
              ),
            }))}
            onSelect={(id) => {
              setTab("tickets");
              void openTicket(id);
            }}
          />
          <ArchivedList
            title="گفتگوهای آرشیوشده"
            emptyText="گفتگوی آرشیوشده‌ای وجود ندارد."
            items={archivedChats.map((item) => ({
              id: item.id,
              title: item.user.fullName,
              meta: new Date(item.lastMessageAt).toLocaleString("fa-IR"),
            }))}
            onSelect={(id) => {
              setTab("chats");
              void openChat(id);
            }}
          />
        </div>
      )}
    </PanelLayout>
  );
}

export default function AdminSupportPage() {
  return (
    <AdminGate>
      <AdminSupport />
    </AdminGate>
  );
}
