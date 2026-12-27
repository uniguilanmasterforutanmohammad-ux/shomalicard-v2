"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Settings,
  Zap,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PanelTabs } from "@/components/layout/panel-tabs";
import { OutboundStatusBadge } from "@/components/notifications/outbound-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  apiRequest,
  type NotificationEventData,
  type NotificationSettingsData,
  type NotificationTemplateData,
  type OutboundMessageData,
  type Paginated,
} from "@/lib/api";
import { outboundBillingLabels } from "@/lib/notification-labels";
import { cn, fa, formatToman } from "@/lib/utils";

type Tab = "events" | "templates" | "sms" | "email" | "settings";

const MESSAGES_PAGE_SIZE = 5;

const tabs: Array<{ key: Tab; label: string; icon: typeof Bell }> = [
  { key: "events", label: "اقدامات سایت", icon: Zap },
  { key: "templates", label: "قالب‌ها", icon: Bell },
  { key: "sms", label: "پیامک‌های ارسالی", icon: MessageSquare },
  { key: "email", label: "ایمیل‌های ارسالی", icon: Mail },
  { key: "settings", label: "تنظیمات و تعرفه", icon: Settings },
];

function AdminNotifications() {
  const [tab, setTab] = useState<Tab>("events");
  const [events, setEvents] = useState<NotificationEventData[]>([]);
  const [templates, setTemplates] = useState<NotificationTemplateData[]>([]);
  const [messages, setMessages] = useState<
    Paginated<OutboundMessageData> | null
  >(null);
  const [messagesPage, setMessagesPage] = useState(1);
  const [settings, setSettings] = useState<NotificationSettingsData | null>(
    null,
  );
  const [selectedEvent, setSelectedEvent] =
    useState<NotificationEventData | null>(null);
  const [attached, setAttached] = useState<
    Record<string, { sendSms: boolean; sendEmail: boolean }>
  >({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [templateForm, setTemplateForm] = useState({
    name: "",
    channel: "SMS" as "SMS" | "EMAIL",
    subject: "",
    body: "",
    bodyId: "",
    variables: [] as string[],
  });
  const [eventForm, setEventForm] = useState({
    key: "",
    title: "",
    category: "GENERAL",
    description: "",
  });
  const [settingsForm, setSettingsForm] = useState({
    smsEnabled: true,
    emailEnabled: true,
    smsPrice: "0",
    emailPrice: "0",
    billingDelayMinutes: "60",
    stopSmsOnNegative: false,
    stopEmailOnNegative: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "events") {
        const [eventData, templateData] = await Promise.all([
          apiRequest<NotificationEventData[]>("/admin/notifications/events"),
          apiRequest<NotificationTemplateData[]>(
            "/admin/notifications/templates",
          ),
        ]);
        setEvents(eventData);
        setTemplates(templateData);
      } else if (tab === "templates") {
        const data = await apiRequest<NotificationTemplateData[]>(
          "/admin/notifications/templates",
        );
        setTemplates(data);
      } else if (tab === "sms" || tab === "email") {
        const data = await apiRequest<Paginated<OutboundMessageData>>(
          `/admin/notifications/messages?channel=${tab === "sms" ? "SMS" : "EMAIL"}&page=${messagesPage}&pageSize=${MESSAGES_PAGE_SIZE}`,
        );
        setMessages(data);
      } else {
        const data = await apiRequest<NotificationSettingsData>(
          "/admin/notifications/settings",
        );
        setSettings(data);
        setSettingsForm({
          smsEnabled: data.smsEnabled,
          emailEnabled: data.emailEnabled,
          smsPrice: String(data.smsPrice),
          emailPrice: String(data.emailPrice),
          billingDelayMinutes: String(data.billingDelayMinutes),
          stopSmsOnNegative: data.stopSmsOnNegative,
          stopEmailOnNegative: data.stopEmailOnNegative,
        });
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tab, messagesPage]);

  useEffect(() => {
    void load();
  }, [load]);

  function selectEvent(event: NotificationEventData) {
    setSelectedEvent(event);
    const map: Record<string, { sendSms: boolean; sendEmail: boolean }> = {};
    for (const item of event.templates) {
      map[item.templateId] = {
        sendSms: item.sendSms ?? true,
        sendEmail: item.sendEmail ?? false,
      };
    }
    setAttached(map);
  }

  async function saveAttachments() {
    if (!selectedEvent) {
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await apiRequest<NotificationEventData[]>(
        `/admin/notifications/events/${selectedEvent.id}/templates`,
        {
          method: "POST",
          body: JSON.stringify({
            templates: Object.entries(attached)
              .filter(([, flags]) => flags.sendSms || flags.sendEmail)
              .map(([templateId, flags]) => ({ templateId, ...flags })),
          }),
        },
      );
      setEvents(data);
      const refreshed = data.find((item) => item.id === selectedEvent.id);
      if (refreshed) {
        selectEvent(refreshed);
      }
      setNotice("قالب‌های متصل به اقدام ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleEvent(event: NotificationEventData) {
    setBusy(true);
    try {
      await apiRequest(`/admin/notifications/events/${event.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !event.isActive }),
      });
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function createEvent() {
    setBusy(true);
    setError("");
    try {
      await apiRequest("/admin/notifications/events", {
        method: "POST",
        body: JSON.stringify(eventForm),
      });
      setEventForm({
        key: "",
        title: "",
        category: "GENERAL",
        description: "",
      });
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function resetTemplateForm() {
    setEditingId(null);
    setTemplateForm({
      name: "",
      channel: "SMS",
      subject: "",
      body: "",
      bodyId: "",
      variables: [],
    });
  }

  function startEditTemplate(template: NotificationTemplateData) {
    setEditingId(template.id);
    setTemplateForm({
      name: template.name,
      channel: "SMS",
      subject: template.subject ?? "",
      body: template.body,
      bodyId: template.bodyId ?? "",
      variables: template.variables ?? [],
    });
    setNotice("");
    setError("");
  }

  async function saveTemplate() {
    setBusy(true);
    setError("");
    const isEdit = Boolean(editingId);
    try {
      await apiRequest(
        editingId
          ? `/admin/notifications/templates/${editingId}`
          : "/admin/notifications/templates",
        {
          method: editingId ? "PATCH" : "POST",
          body: JSON.stringify(templateForm),
        },
      );
      resetTemplateForm();
      setNotice(isEdit ? "قالب ویرایش شد." : "قالب جدید ساخته شد.");
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteTemplate(template: NotificationTemplateData) {
    if (
      !window.confirm(
        `قالب «${template.name}» حذف شود؟ این قالب از همهٔ اقدامات جدا می‌شود.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/admin/notifications/templates/${template.id}`, {
        method: "DELETE",
      });
      if (editingId === template.id) {
        resetTemplateForm();
      }
      setNotice("قالب حذف شد.");
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleTemplate(template: NotificationTemplateData) {
    setBusy(true);
    try {
      await apiRequest(`/admin/notifications/templates/${template.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !template.isActive }),
      });
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await apiRequest<NotificationSettingsData>(
        "/admin/notifications/settings",
        {
          method: "PATCH",
          body: JSON.stringify({
            smsEnabled: settingsForm.smsEnabled,
            emailEnabled: settingsForm.emailEnabled,
            smsPrice: Number(settingsForm.smsPrice),
            emailPrice: Number(settingsForm.emailPrice),
            billingDelayMinutes: Number(settingsForm.billingDelayMinutes),
            stopSmsOnNegative: settingsForm.stopSmsOnNegative,
            stopEmailOnNegative: settingsForm.stopEmailOnNegative,
          }),
        },
      );
      setSettings(data);
      setNotice("تنظیمات اعلان‌ها ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="اعلان‌ها و پیامک"
      subtitle="اقدامات سایت، قالب‌ها، پیامک/ایمیل‌های ارسالی و تعرفه‌ها"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <PanelTabs
        tabs={tabs}
        value={tab}
        onChange={(key) => {
          setTab(key);
          setMessagesPage(1);
          setSelectedEvent(null);
          setNotice("");
          setEditingId(null);
        }}
      />

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : tab === "events" ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-2">
            {events.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => selectEvent(event)}
                className={cn(
                  "w-full rounded-2xl border p-4 text-start hover:bg-muted/40",
                  selectedEvent?.id === event.id
                    ? "border-brand bg-brand/5"
                    : "border-border",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{event.title}</p>
                    <p className="text-[11px] text-muted-foreground" dir="ltr">
                      {event.key}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{event.category}</Badge>
                    <Badge
                      variant={event.isActive ? "success" : "default"}
                    >
                      {event.isActive ? "فعال" : "غیرفعال"}
                    </Badge>
                    <Badge variant="brand">
                      {fa(event.templates.length)} قالب
                    </Badge>
                  </div>
                </div>
                {event.description ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {event.description}
                  </p>
                ) : null}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {selectedEvent ? (
              <Card className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{selectedEvent.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      قالب‌های پیامک/ایمیل متصل
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void toggleEvent(selectedEvent)}
                  >
                    {selectedEvent.isActive ? "غیرفعال" : "فعال"}
                  </Button>
                </div>
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {templates.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      ابتدا یک قالب بسازید.
                    </p>
                  ) : (
                    templates.map((template) => {
                      const flags = attached[template.id];
                      return (
                        <div
                          key={template.id}
                          className="rounded-xl border border-border p-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="min-w-0 font-medium">
                              {template.name}
                            </span>
                            <span className="shrink-0 text-muted-foreground">
                              {template.isActive ? "فعال" : "غیرفعال"}
                            </span>
                          </div>
                          <div className="mt-1.5 flex gap-4">
                            <label className="flex items-center gap-1">
                              <input
                                type="checkbox"
                                checked={flags?.sendSms ?? false}
                                onChange={(event) =>
                                  setAttached((current) => {
                                    const prev = current[template.id] ?? {
                                      sendSms: false,
                                      sendEmail: false,
                                    };
                                    return {
                                      ...current,
                                      [template.id]: {
                                        ...prev,
                                        sendSms: event.target.checked,
                                      },
                                    };
                                  })
                                }
                              />
                              پیامک
                            </label>
                            <label className="flex items-center gap-1">
                              <input
                                type="checkbox"
                                checked={flags?.sendEmail ?? false}
                                onChange={(event) =>
                                  setAttached((current) => {
                                    const prev = current[template.id] ?? {
                                      sendSms: false,
                                      sendEmail: false,
                                    };
                                    return {
                                      ...current,
                                      [template.id]: {
                                        ...prev,
                                        sendEmail: event.target.checked,
                                      },
                                    };
                                  })
                                }
                              />
                              ایمیل
                            </label>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <Button
                  className="mt-3 w-full"
                  onClick={() => void saveAttachments()}
                  disabled={busy}
                >
                  ذخیره اتصال قالب‌ها
                </Button>
              </Card>
            ) : null}

            <Card className="space-y-2 p-4">
              <p className="text-sm font-semibold">اقدام جدید</p>
              <Input
                placeholder="کلید یکتا مثل order.paid"
                dir="ltr"
                value={eventForm.key}
                onChange={(event) =>
                  setEventForm((current) => ({
                    ...current,
                    key: event.target.value,
                  }))
                }
              />
              <Input
                placeholder="عنوان اقدام"
                value={eventForm.title}
                onChange={(event) =>
                  setEventForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />
              <Input
                placeholder="دسته"
                value={eventForm.category}
                onChange={(event) =>
                  setEventForm((current) => ({
                    ...current,
                    category: event.target.value,
                  }))
                }
              />
              <Textarea
                placeholder="توضیح کوتاه"
                rows={2}
                value={eventForm.description}
                onChange={(event) =>
                  setEventForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
              <Button
                size="sm"
                className="w-full"
                disabled={busy || !eventForm.key || !eventForm.title}
                onClick={() => void createEvent()}
              >
                <Plus className="size-4" />
                افزودن اقدام
              </Button>
            </Card>
          </div>
        </div>
      ) : tab === "templates" ? (
        <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
          <Card className="space-y-2 p-4">
            <p className="text-sm font-semibold">
              {editingId ? "ویرایش قالب" : "قالب جدید"}
            </p>
            <Input
              placeholder="نام قالب (اختیاری)"
              value={templateForm.name}
              onChange={(event) =>
                setTemplateForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
            />
            <Input
              placeholder="شناسه متن ملی‌پیامک (bodyId)"
              dir="ltr"
              inputMode="numeric"
              value={templateForm.bodyId}
              onChange={(event) =>
                setTemplateForm((current) => ({
                  ...current,
                  bodyId: event.target.value,
                }))
              }
            />
            <Input
              placeholder="موضوع ایمیل (اختیاری)"
              value={templateForm.subject}
              onChange={(event) =>
                setTemplateForm((current) => ({
                  ...current,
                  subject: event.target.value,
                }))
              }
            />
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                متغیرهای متن به ترتیب {"{0}"}، {"{1}"}، ... (کلید داده یا متن
                دلخواه)
              </Label>
              {templateForm.variables.map((value, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="w-6 text-center text-[11px] text-muted-foreground">
                    {`{${index}}`}
                  </span>
                  <Input
                    list="sms-variable-keys"
                    value={value}
                    placeholder="fullName یا متن دلخواه"
                    onChange={(event) =>
                      setTemplateForm((current) => ({
                        ...current,
                        variables: current.variables.map((item, i) =>
                          i === index ? event.target.value : item,
                        ),
                      }))
                    }
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setTemplateForm((current) => ({
                        ...current,
                        variables: current.variables.filter(
                          (_, i) => i !== index,
                        ),
                      }))
                    }
                  >
                    حذف
                  </Button>
                </div>
              ))}
              <datalist id="sms-variable-keys">
                <option value="fullName" />
                <option value="phone" />
                <option value="email" />
                <option value="eventTitle" />
                <option value="message" />
              </datalist>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setTemplateForm((current) => ({
                    ...current,
                    variables: [...current.variables, ""],
                  }))
                }
              >
                <Plus className="size-4" />
                افزودن متغیر
              </Button>
            </div>
            <Textarea
              placeholder="متن قالب. متغیرها: {0} {1} یا {{fullName}}"
              rows={5}
              value={templateForm.body}
              onChange={(event) =>
                setTemplateForm((current) => ({
                  ...current,
                  body: event.target.value,
                }))
              }
            />
            <div className="flex gap-2">
              <Button
                className="flex-1"
                disabled={busy || !templateForm.body}
                onClick={() => void saveTemplate()}
              >
                {editingId ? "ذخیره تغییرات" : "افزودن قالب"}
              </Button>
              {editingId ? (
                <Button variant="outline" onClick={resetTemplateForm}>
                  انصراف
                </Button>
              ) : null}
            </div>
          </Card>
          <div className="space-y-2">
            {templates.map((template) => (
              <Card key={template.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{template.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {template.subject ? `موضوع: ${template.subject}` : "بدون موضوع ایمیل"}
                      {template.bodyId ? ` · bodyId: ${template.bodyId}` : ""}
                    </p>
                    {template.variables && template.variables.length > 0 ? (
                      <p
                        className="mt-0.5 text-[10px] text-muted-foreground"
                        dir="ltr"
                      >
                        {template.variables
                          .map((variable, index) => `{${index}}=${variable}`)
                          .join(", ")}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={template.isActive ? "success" : "default"}
                    >
                      {template.isActive ? "فعال" : "غیرفعال"}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void toggleTemplate(template)}
                    >
                      {template.isActive ? "غیرفعال" : "فعال"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => startEditTemplate(template)}
                    >
                      ویرایش
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => void deleteTemplate(template)}
                    >
                      حذف
                    </Button>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap rounded-xl bg-muted/40 p-2 text-xs leading-6">
                  {template.body}
                </p>
              </Card>
            ))}
          </div>
        </div>
      ) : tab === "sms" || tab === "email" ? (
        !messages || messages.items.length === 0 ? (
          <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
            {tab === "sms"
              ? "پیامکی ارسال نشده است."
              : "ایمیلی ارسال نشده است."}
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-start font-medium">کاربر</th>
                    <th className="px-3 py-2 text-start font-medium">گیرنده</th>
                    <th className="px-3 py-2 text-start font-medium">متن</th>
                    <th className="px-3 py-2 text-start font-medium">وضعیت</th>
                    <th className="px-3 py-2 text-start font-medium">هزینه</th>
                    <th className="px-3 py-2 text-start font-medium">کسر</th>
                    <th className="px-3 py-2 text-start font-medium">زمان</th>
                  </tr>
                </thead>
                <tbody>
                  {messages.items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border last:border-0"
                    >
                      <td data-label="کاربر" className="px-3 py-2">
                        <p className="font-medium">{item.user?.fullName}</p>
                        <p
                          dir="ltr"
                          className="text-[11px] text-muted-foreground"
                        >
                          {item.user?.phone ?? item.user?.email ?? "—"}
                        </p>
                      </td>
                      <td
                        data-label="گیرنده"
                        className="px-3 py-2 text-xs text-muted-foreground"
                        dir="ltr"
                      >
                        {item.recipient}
                      </td>
                      <td
                        data-label="متن"
                        className="max-w-[18rem] px-3 py-2"
                      >
                        <p className="line-clamp-2 text-xs">
                          {item.subject ? `${item.subject} — ` : ""}
                          {item.body}
                        </p>
                        {item.error ? (
                          <p className="text-[10px] text-destructive">
                            {item.error}
                          </p>
                        ) : null}
                      </td>
                      <td data-label="وضعیت" className="px-3 py-2">
                        <OutboundStatusBadge status={item.status} />
                      </td>
                      <td data-label="هزینه" className="px-3 py-2 text-xs">
                        {formatToman(item.price)}
                      </td>
                      <td data-label="کسر" className="px-3 py-2 text-xs">
                        {outboundBillingLabels[item.billingStatus] ??
                          item.billingStatus}
                      </td>
                      <td
                        data-label="زمان"
                        className="px-3 py-2 text-[11px] text-muted-foreground"
                      >
                        {new Date(item.createdAt).toLocaleString("fa-IR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination
                page={messages.page}
                pageSize={messages.pageSize}
                total={messages.total}
                onPageChange={setMessagesPage}
                disabled={loading}
              />
            </div>
          </Card>
        )
      ) : (
        <Card className="max-w-2xl space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="sms-price">تعرفه هر پیامک (تومان)</Label>
              <Input
                id="sms-price"
                dir="ltr"
                inputMode="numeric"
                value={settingsForm.smsPrice}
                onChange={(event) =>
                  setSettingsForm((current) => ({
                    ...current,
                    smsPrice: event.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="email-price">تعرفه هر ایمیل (تومان)</Label>
              <Input
                id="email-price"
                dir="ltr"
                inputMode="numeric"
                value={settingsForm.emailPrice}
                onChange={(event) =>
                  setSettingsForm((current) => ({
                    ...current,
                    emailPrice: event.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="billing-delay">
                مهلت کسر از کیف پول (دقیقه)
              </Label>
              <Input
                id="billing-delay"
                dir="ltr"
                inputMode="numeric"
                value={settingsForm.billingDelayMinutes}
                onChange={(event) =>
                  setSettingsForm((current) => ({
                    ...current,
                    billingDelayMinutes: event.target.value,
                  }))
                }
              />
            </div>
          </div>
          <div className="space-y-2 rounded-xl border border-border p-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settingsForm.smsEnabled}
                onChange={(event) =>
                  setSettingsForm((current) => ({
                    ...current,
                    smsEnabled: event.target.checked,
                  }))
                }
              />
              ارسال پیامک فعال باشد
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settingsForm.emailEnabled}
                onChange={(event) =>
                  setSettingsForm((current) => ({
                    ...current,
                    emailEnabled: event.target.checked,
                  }))
                }
              />
              ارسال ایمیل فعال باشد
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settingsForm.stopSmsOnNegative}
                onChange={(event) =>
                  setSettingsForm((current) => ({
                    ...current,
                    stopSmsOnNegative: event.target.checked,
                  }))
                }
              />
              در صورت منفی/کمبود موجودی، ارسال پیامک متوقف شود
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settingsForm.stopEmailOnNegative}
                onChange={(event) =>
                  setSettingsForm((current) => ({
                    ...current,
                    stopEmailOnNegative: event.target.checked,
                  }))
                }
              />
              در صورت منفی/کمبود موجودی، ارسال ایمیل متوقف شود
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            هزینه هر پیامک/ایمیل پس از مهلت تعیین‌شده از کیف پول کاربر کسر
            می‌شود. در صورت کمبود موجودی، کیف پول منفی می‌شود مگر گزینه توقف
            فعال باشد.
          </p>
          <Button onClick={() => void saveSettings()} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            ذخیره تنظیمات
          </Button>
          {settings ? (
            <p className="text-[11px] text-muted-foreground">
              آخرین به‌روزرسانی:{" "}
              {new Date(settings.updatedAt).toLocaleString("fa-IR")}
            </p>
          ) : null}
        </Card>
      )}
    </PanelLayout>
  );
}

export default function AdminNotificationsPage() {
  return (
    <AdminGate>
      <AdminNotifications />
    </AdminGate>
  );
}
