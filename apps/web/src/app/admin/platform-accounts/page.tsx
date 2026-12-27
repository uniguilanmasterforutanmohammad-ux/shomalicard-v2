"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Copy,
  ExternalLink,
  Eye,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  apiRequest,
  type PlatformAccountData,
  type PlatformAccountKind,
} from "@/lib/api";

const KIND_OPTIONS: Array<{ value: PlatformAccountKind; label: string }> = [
  { value: "APARAT", label: "آپارات" },
  { value: "INSTAGRAM", label: "اینستاگرام" },
  { value: "TELEGRAM", label: "تلگرام" },
  { value: "WHATSAPP", label: "واتس‌اپ" },
  { value: "EITAA", label: "ایتا" },
  { value: "BALE", label: "بله" },
  { value: "YOUTUBE", label: "یوتیوب" },
  { value: "LINKEDIN", label: "لینکدین" },
  { value: "TWITTER", label: "توییتر / ایکس" },
  { value: "TIKTOK", label: "تیک‌تاک" },
  { value: "SOCIAL", label: "شبکه اجتماعی دیگر" },
  { value: "EMAIL", label: "ایمیل" },
  { value: "PHONE", label: "شماره تماس" },
  { value: "WEBSITE", label: "وب‌سایت" },
  { value: "OTHER", label: "سایر" },
];

interface FormState {
  title: string;
  kind: PlatformAccountKind;
  username: string;
  secret: string;
  phone: string;
  url: string;
  loginUrl: string;
  usernameField: string;
  passwordField: string;
  notes: string;
  isActive: boolean;
}

const EMPTY: FormState = {
  title: "",
  kind: "OTHER",
  username: "",
  secret: "",
  phone: "",
  url: "",
  loginUrl: "",
  usernameField: "",
  passwordField: "",
  notes: "",
  isActive: true,
};

function kindLabel(kind: PlatformAccountKind): string {
  return KIND_OPTIONS.find((option) => option.value === kind)?.label ?? kind;
}

function AdminPlatformAccounts() {
  const [items, setItems] = useState<PlatformAccountData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"" | PlatformAccountKind>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [deleteTarget, setDeleteTarget] = useState<PlatformAccountData | null>(
    null,
  );
  const [reveal, setReveal] = useState<{
    title: string;
    username: string | null;
    secret: string | null;
  } | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) {
        params.set("search", search.trim());
      }
      if (kindFilter) {
        params.set("kind", kindFilter);
      }
      const query = params.toString();
      const data = await apiRequest<PlatformAccountData[]>(
        `/admin/platform-accounts${query ? `?${query}` : ""}`,
      );
      setItems(Array.isArray(data) ? data : []);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, kindFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 300);
    return () => window.clearTimeout(timer);
  }, [load]);

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function startEdit(account: PlatformAccountData) {
    setEditingId(account.id);
    setForm({
      title: account.title,
      kind: account.kind,
      username: account.username ?? "",
      secret: "",
      phone: account.phone ?? "",
      url: account.url ?? "",
      loginUrl: account.loginUrl ?? "",
      usernameField: account.usernameField ?? "",
      passwordField: account.passwordField ?? "",
      notes: account.notes ?? "",
      isActive: account.isActive,
    });
  }

  async function submit() {
    if (form.title.trim().length < 2) {
      setError("عنوان حساب باید حداقل ۲ کاراکتر باشد");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const payload: Record<string, unknown> = {
      title: form.title.trim(),
      kind: form.kind,
      username: form.username.trim(),
      phone: form.phone.trim(),
      url: form.url.trim(),
      loginUrl: form.loginUrl.trim(),
      usernameField: form.usernameField.trim(),
      passwordField: form.passwordField.trim(),
      notes: form.notes.trim(),
      isActive: form.isActive,
    };
    if (form.secret) {
      payload.secret = form.secret;
    }
    try {
      if (editingId) {
        await apiRequest(`/admin/platform-accounts/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/admin/platform-accounts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      reset();
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleteTarget) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/admin/platform-accounts/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function revealSecret(account: PlatformAccountData) {
    setActionId(account.id);
    setError("");
    try {
      const data = await apiRequest<{
        username: string | null;
        secret: string | null;
      }>(`/admin/platform-accounts/${account.id}/reveal`);
      setReveal({
        title: account.title,
        username: data.username,
        secret: data.secret,
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setActionId(null);
    }
  }

  async function autoLogin(account: PlatformAccountData) {
    setActionId(account.id);
    setError("");
    setNotice("");
    try {
      const data = await apiRequest<{ url: string | null }>(
        `/admin/platform-accounts/${account.id}/auto-login`,
      );
      if (!data.url) {
        setNotice(
          "برای این حساب «آدرس ورود» ثبت نشده است؛ ابتدا آن را ویرایش کنید.",
        );
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setActionId(null);
    }
  }

  async function copy(text: string | null) {
    if (!text) {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setNotice("در حافظه کپی شد.");
    } catch {
      setNotice("کپی خودکار ممکن نشد؛ متن را دستی انتخاب کنید.");
    }
  }

  const filtered = useMemo(() => items, [items]);

  return (
    <PanelLayout
      variant="admin"
      title="حساب‌های پلتفرم"
      subtitle="گاوصندوق حساب‌های شبکه‌های اجتماعی، شماره‌ها و دسترسی‌های تیم"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <h3 className="mb-4 text-sm font-semibold">
            {editingId ? "ویرایش حساب" : "حساب جدید"}
          </h3>
          <div className="space-y-3">
            <div>
              <Label htmlFor="pa-title">عنوان *</Label>
              <Input
                id="pa-title"
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="مثال: اینستاگرام رسمی شمالی‌کارت"
              />
            </div>
            <div>
              <Label htmlFor="pa-kind">نوع</Label>
              <Select
                id="pa-kind"
                value={form.kind}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    kind: event.target.value as PlatformAccountKind,
                  }))
                }
              >
                {KIND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="pa-username">نام کاربری / شناسه</Label>
              <Input
                id="pa-username"
                dir="ltr"
                value={form.username}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    username: event.target.value,
                  }))
                }
                placeholder="username@example.com"
              />
            </div>
            <div>
              <Label htmlFor="pa-secret">
                گذرواژه {editingId ? "(برای تغییر پر کنید)" : ""}
              </Label>
              <Input
                id="pa-secret"
                dir="ltr"
                type="password"
                autoComplete="new-password"
                value={form.secret}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    secret: event.target.value,
                  }))
                }
                placeholder="••••••••"
              />
              <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                <ShieldCheck className="size-3.5 text-success" />
                با AES-256-GCM و کلید مشتق‌شده (HKDF) رمزنگاری می‌شود.
              </p>
            </div>
            <div>
              <Label htmlFor="pa-phone">شماره تماس</Label>
              <Input
                id="pa-phone"
                dir="ltr"
                value={form.phone}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                placeholder="09123456789"
              />
            </div>
            <div>
              <Label htmlFor="pa-url">آدرس صفحهٔ حساب</Label>
              <Input
                id="pa-url"
                dir="ltr"
                value={form.url}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    url: event.target.value,
                  }))
                }
                placeholder="https://instagram.com/..."
              />
            </div>
            <div>
              <Label htmlFor="pa-login">آدرس ورود (برای ورود خودکار)</Label>
              <Input
                id="pa-login"
                dir="ltr"
                value={form.loginUrl}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    loginUrl: event.target.value,
                  }))
                }
                placeholder="https://example.com/login"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="pa-userfield">فیلد نام کاربری</Label>
                <Input
                  id="pa-userfield"
                  dir="ltr"
                  value={form.usernameField}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      usernameField: event.target.value,
                    }))
                  }
                  placeholder="username / email"
                />
              </div>
              <div>
                <Label htmlFor="pa-passfield">فیلد گذرواژه</Label>
                <Input
                  id="pa-passfield"
                  dir="ltr"
                  value={form.passwordField}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      passwordField: event.target.value,
                    }))
                  }
                  placeholder="password"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="pa-notes">یادداشت</Label>
              <Textarea
                id="pa-notes"
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="توضیحات دسترسی، شمارهٔ بازیابی، نکات امنیتی…"
              />
            </div>
            <div>
              <Label htmlFor="pa-active">وضعیت</Label>
              <Select
                id="pa-active"
                value={form.isActive ? "1" : "0"}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    isActive: event.target.value === "1",
                  }))
                }
              >
                <option value="1">فعال</option>
                <option value="0">غیرفعال</option>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                onClick={() => void submit()}
                disabled={busy}
                className="flex-1"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : editingId ? (
                  <Pencil className="size-4" />
                ) : (
                  <Plus className="size-4" />
                )}
                {editingId ? "ذخیره" : "افزودن"}
              </Button>
              {editingId ? (
                <Button type="button" variant="outline" onClick={reset}>
                  <X className="size-4" />
                </Button>
              ) : null}
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="جست‌وجوی عنوان، نام کاربری یا شماره"
              className="max-w-xs flex-1"
            />
            <Select
              value={kindFilter}
              onChange={(event) =>
                setKindFilter(event.target.value as "" | PlatformAccountKind)
              }
              className="max-w-[12rem]"
              aria-label="فیلتر نوع"
            >
              <option value="">همهٔ انواع</option>
              {KIND_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>

          {error ? (
            <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="mb-3 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
              {notice}
            </p>
          ) : null}

          {loading ? (
            <div className="flex justify-center py-10 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
              <KeyRound className="size-6" />
              هنوز حسابی ثبت نشده است.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filtered.map((account) => (
                <li key={account.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">
                          {account.title}
                        </span>
                        <Badge variant="outline">{kindLabel(account.kind)}</Badge>
                        {account.hasSecret ? (
                          <Badge variant="success">
                            <ShieldCheck className="size-3" />
                            گذرواژه دارد
                          </Badge>
                        ) : (
                          <Badge variant="default">بدون گذرواژه</Badge>
                        )}
                        {!account.isActive ? (
                          <Badge variant="danger">غیرفعال</Badge>
                        ) : null}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {account.username ? (
                          <span dir="ltr">{account.username}</span>
                        ) : null}
                        {account.phone ? (
                          <span dir="ltr">{account.phone}</span>
                        ) : null}
                        {account.url ? (
                          <a
                            href={account.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-brand hover:underline"
                          >
                            <ExternalLink className="size-3" />
                            صفحهٔ حساب
                          </a>
                        ) : null}
                      </div>
                      {account.notes ? (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {account.notes}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actionId === account.id || !account.hasSecret}
                        onClick={() => void revealSecret(account)}
                      >
                        <Eye className="size-4" />
                        نمایش رمز
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actionId === account.id || !account.loginUrl}
                        onClick={() => void autoLogin(account)}
                      >
                        <ExternalLink className="size-4" />
                        ورود خودکار
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => startEdit(account)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setDeleteTarget(account)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            همهٔ گذرواژه‌ها با AES-256-GCM و کلید مشتق‌شده با HKDF-SHA256 در
            گاوصندوق رمزنگاری می‌شوند. هر بار «نمایش رمز» یا «ورود خودکار» در
            تاریخچهٔ سیستم ثبت می‌شود. جزئیات در `docs/crypto-encryption.md`.
          </p>
        </Card>
      </div>

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={busy}
        title="تایید حذف حساب"
        description={
          deleteTarget
            ? `حساب «${deleteTarget.title}» و گذرواژهٔ رمزنگاری‌شدهٔ آن حذف شود؟`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />

      {reveal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-semibold">گذرواژهٔ «{reveal.title}»</h3>
              <button
                type="button"
                onClick={() => setReveal(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                aria-label="بستن"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <p className="mb-1 text-xs text-muted-foreground">نام کاربری</p>
                <div className="flex items-center gap-2">
                  <code
                    dir="ltr"
                    className="flex-1 break-all rounded-lg bg-muted px-2 py-1.5 text-xs"
                  >
                    {reveal.username ?? "—"}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => void copy(reveal.username)}
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs text-muted-foreground">گذرواژه</p>
                <div className="flex items-center gap-2">
                  <code
                    dir="ltr"
                    className="flex-1 break-all rounded-lg bg-muted px-2 py-1.5 text-xs"
                  >
                    {reveal.secret ?? "—"}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => void copy(reveal.secret)}
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              این مشاهده در تاریخچهٔ سیستم با نام شما ثبت شد.
            </p>
          </div>
        </div>
      ) : null}
    </PanelLayout>
  );
}

export default function AdminPlatformAccountsPage() {
  return (
    <AdminGate>
      <AdminPlatformAccounts />
    </AdminGate>
  );
}
