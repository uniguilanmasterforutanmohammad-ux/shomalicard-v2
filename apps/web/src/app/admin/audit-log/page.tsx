"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  History,
  Loader2,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  apiRequest,
  refreshSession,
  type AuditLogCatalogData,
  type AuditLogCategory,
  type AuditLogData,
  type AuditLogSettingsData,
  type PaginatedAuditLogs,
} from "@/lib/api";
import { fa } from "@/lib/utils";

const PAGE_SIZE_OPTIONS = [30, 50, 100];

const CATEGORY_LABELS: Record<AuditLogCategory, string> = {
  AUTH: "احراز هویت",
  USER: "کاربر",
  WALLET: "کیف پول",
  PAYMENT: "پرداخت",
  INQUIRY: "استعلام",
  BUSINESS: "کسب‌وکار",
  NOTIFICATION: "اعلان",
  ADMIN: "مدیریت",
  REQUEST: "درخواست سرور",
  SYSTEM: "سیستم",
};

const CATEGORY_VARIANTS: Record<
  AuditLogCategory,
  "default" | "brand" | "success" | "warning" | "danger" | "outline"
> = {
  AUTH: "brand",
  USER: "default",
  WALLET: "success",
  PAYMENT: "warning",
  INQUIRY: "brand",
  BUSINESS: "default",
  NOTIFICATION: "outline",
  ADMIN: "danger",
  REQUEST: "outline",
  SYSTEM: "default",
};

interface Filters {
  search: string;
  category: "" | AuditLogCategory;
  actorId: string;
  from: string;
  to: string;
}

const EMPTY_FILTERS: Filters = {
  search: "",
  category: "",
  actorId: "",
  from: "",
  to: "",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function buildQuery(filters: Filters, page: number, pageSize: number): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) {
    params.set("search", filters.search.trim());
  }
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.actorId.trim()) {
    params.set("actorId", filters.actorId.trim());
  }
  if (filters.from) {
    params.set("from", filters.from);
  }
  if (filters.to) {
    params.set("to", filters.to);
  }
  params.set("page", String(page));
  params.set("pageSize", String(pageSize));
  return params.toString();
}

function buildFilterQuery(filters: Filters): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) {
    params.set("search", filters.search.trim());
  }
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.actorId.trim()) {
    params.set("actorId", filters.actorId.trim());
  }
  if (filters.from) {
    params.set("from", filters.from);
  }
  if (filters.to) {
    params.set("to", filters.to);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

function AdminAuditLog() {
  const [tab, setTab] = useState<"logs" | "settings">("logs");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [pageSize, setPageSize] = useState(30);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedAuditLogs | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [settings, setSettings] = useState<AuditLogSettingsData | null>(null);
  const [catalog, setCatalog] = useState<AuditLogCatalogData | null>(null);
  const [retentionMonths, setRetentionMonths] = useState("6");
  const [disabledCategories, setDisabledCategories] = useState<string[]>([]);
  const [disabledActions, setDisabledActions] = useState<string[]>([]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = buildQuery(applied, page, pageSize);
      const result = await apiRequest<PaginatedAuditLogs>(
        `/admin/audit-log?${query}`,
      );
      setData(result);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [applied, page, pageSize]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [settingsResult, catalogResult] = await Promise.all([
        apiRequest<AuditLogSettingsData>("/admin/audit-log/settings"),
        apiRequest<AuditLogCatalogData>("/admin/audit-log/catalog"),
      ]);
      setSettings(settingsResult);
      setCatalog(catalogResult);
      setRetentionMonths(String(settingsResult.retentionMonths));
      setDisabledCategories(settingsResult.disabledCategories ?? []);
      setDisabledActions(settingsResult.disabledActions ?? []);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  function toggleAction(key: string) {
    setDisabledActions((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );
  }

  function setCategoryEnabled(key: string, enabled: boolean) {
    setDisabledCategories((current) =>
      enabled ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  function setCategoryActionsEnabled(
    keys: string[],
    enabled: boolean,
  ) {
    setDisabledActions((current) =>
      enabled
        ? current.filter((item) => !keys.includes(item))
        : Array.from(new Set([...current, ...keys])),
    );
  }

  function actionEnabled(key: string): boolean {
    return !disabledActions.includes(key);
  }

  function actionLabel(action: string): string | null {
    if (!catalog) {
      return null;
    }
    const exact = catalog.actions.find((item) => item.key === action);
    if (exact) {
      return exact.label;
    }
    const group = catalog.actions.find((item) =>
      action.startsWith(`${item.key}.`),
    );
    return group?.label ?? null;
  }

  useEffect(() => {
    if (tab === "logs") {
      void loadLogs();
    } else {
      void loadSettings();
    }
  }, [tab, loadLogs, loadSettings]);

  function applyFilters() {
    setPage(1);
    setApplied({ ...filters });
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  }

  async function exportCsv() {
    setExporting(true);
    setError("");
    try {
      const url = `/api/admin/audit-log/export${buildFilterQuery(applied)}`;
      let response = await fetch(url, { credentials: "include" });
      if (response.status === 401) {
        const refreshed = await refreshSession();
        if (refreshed) {
          response = await fetch(url, { credentials: "include" });
        }
      }
      if (!response.ok) {
        throw new Error(`خروجی گرفتن ناموفق بود (${response.status})`);
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      link.href = objectUrl;
      link.download = `audit-log-${stamp}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      setNotice("فایل خروجی دانلود شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setExporting(false);
    }
  }

  async function saveSettings() {
    const months = Number(retentionMonths);
    if (!Number.isInteger(months) || months < 1 || months > 120) {
      setError("مدت نگهداری باید بین ۱ تا ۱۲۰ ماه باشد");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<AuditLogSettingsData>(
        "/admin/audit-log/settings",
        {
          method: "PATCH",
          body: JSON.stringify({
            retentionMonths: months,
            disabledCategories,
            disabledActions,
          }),
        },
      );
      setSettings(result);
      setRetentionMonths(String(result.retentionMonths));
      setDisabledCategories(result.disabledCategories ?? []);
      setDisabledActions(result.disabledActions ?? []);
      setNotice("تنظیمات تاریخچه ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function runCleanup() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{
        removed: number;
        retentionMonths: number;
      }>("/admin/audit-log/cleanup", { method: "POST" });
      setNotice(
        result.removed > 0
          ? `${fa(result.removed)} رکورد قدیمی پاک شد.`
          : "رکورد قدیمی‌تری برای پاک‌سازی وجود نداشت.",
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function renderDetails(row: AuditLogData) {
    const entries: Array<[string, string]> = [
      ["شناسه کاربر", row.actorId ?? "—"],
      ["نقش", row.actorRole ?? "—"],
      ["شناسه هدف", row.targetId ?? "—"],
      ["هدف", row.targetLabel ?? "—"],
      ["متد", row.method ?? "—"],
      ["مسیر", row.path ?? "—"],
      ["کد وضعیت", row.statusCode != null ? String(row.statusCode) : "—"],
      ["مدت", row.durationMs != null ? `${row.durationMs} ms` : "—"],
      ["IP", row.ip ?? "—"],
      ["مرورگر", row.userAgent ?? "—"],
    ];
    return (
      <tr className="bg-muted/30">
        <td colSpan={7} className="p-3">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
            {entries.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="shrink-0 text-muted-foreground">{label}:</dt>
                <dd dir="ltr" className="break-all text-foreground">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {row.metadata != null ? (
            <pre
              dir="ltr"
              className="mt-2 max-h-48 overflow-x-hidden overflow-y-auto rounded-lg bg-background p-2 text-[11px] whitespace-pre-wrap break-all text-muted-foreground"
            >
              {JSON.stringify(row.metadata, null, 2)}
            </pre>
          ) : null}
        </td>
      </tr>
    );
  }

  return (
    <PanelLayout
      variant="admin"
      title="تاریخچه سیستم"
      subtitle="ثبت ماندگار درخواست‌ها، ورود کاربران، تراکنش‌ها و اقدامات مدیریتی"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { value: "logs", label: "تاریخچه" },
            { value: "settings", label: "تنظیمات نگهداری" },
          ] as const
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setTab(item.value)}
            className={
              tab === item.value
                ? "rounded-lg bg-card px-3 py-1.5 text-sm font-medium text-foreground shadow-sm"
                : "rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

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

      {tab === "logs" ? (
        <Card className="p-5">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={filters.search}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    search: event.target.value,
                  }))
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    applyFilters();
                  }
                }}
                placeholder="جستجو در متن، اقدام، کاربر، هدف، مسیر یا IP"
              />
            </div>
            <select
              value={filters.category}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  category: event.target.value as Filters["category"],
                }))
              }
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
            >
              <option value="">همه دسته‌ها</option>
              {(Object.keys(CATEGORY_LABELS) as AuditLogCategory[]).map(
                (category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABELS[category]}
                  </option>
                ),
              )}
            </select>
            <Input
              value={filters.actorId}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  actorId: event.target.value,
                }))
              }
              placeholder="شناسه کاربر"
              dir="ltr"
            />
            <div>
              <Label htmlFor="audit-from" className="mb-1 block text-xs">
                از تاریخ
              </Label>
              <Input
                id="audit-from"
                type="date"
                value={filters.from}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    from: event.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="audit-to" className="mb-1 block text-xs">
                تا تاریخ
              </Label>
              <Input
                id="audit-to"
                type="date"
                value={filters.to}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    to: event.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="audit-size" className="mb-1 block text-xs">
                تعداد در صفحه
              </Label>
              <select
                id="audit-size"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {fa(size)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
              <Button onClick={applyFilters} disabled={loading}>
                <Search className="size-4" />
                اعمال فیلتر
              </Button>
              <Button variant="outline" onClick={clearFilters} disabled={loading}>
                <X className="size-4" />
                پاک‌کردن فیلترها
              </Button>
              <Button
                variant="outline"
                onClick={() => void loadLogs()}
                disabled={loading}
              >
                <RefreshCw className="size-4" />
                بازخوانی
              </Button>
              <Button
                variant="outline"
                onClick={() => void exportCsv()}
                disabled={exporting}
              >
                {exporting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                خروجی CSV
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-10 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              رکوردی مطابق فیلترها یافت نشد.
            </p>
          ) : (
            <>
              <div className="responsive-table">
                <table className="w-full text-sm">
                  <thead className="border-b border-border text-xs text-muted-foreground">
                    <tr>
                      <th className="p-2 text-start">زمان</th>
                      <th className="p-2 text-start">دسته</th>
                      <th className="p-2 text-start">اقدام</th>
                      <th className="p-2 text-start">خلاصه</th>
                      <th className="p-2 text-start">کاربر</th>
                      <th className="p-2 text-start">هدف</th>
                      <th className="p-2 text-start">جزئیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((row) => (
                      <FragmentRow
                        key={row.id}
                        row={row}
                        actionLabel={actionLabel(row.action)}
                        expanded={expanded === row.id}
                        onToggle={() =>
                          setExpanded((current) =>
                            current === row.id ? null : row.id,
                          )
                        }
                        details={renderDetails(row)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                onPageChange={setPage}
                disabled={loading}
              />
            </>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="max-w-xl p-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <Settings2 className="size-4 text-brand" />
              مدت نگهداری تاریخچه
            </h3>
            <p className="mb-4 text-xs text-muted-foreground">
              رکوردهای قدیمی‌تر از این مدت به‌صورت خودکار پاک می‌شوند. این تنظیم
              روی همه دسته‌ها اعمال می‌شود.
            </p>
            {loading ? (
              <div className="flex justify-center py-8 text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="retention-months" className="mb-1 block">
                    مدت نگهداری (ماه)
                  </Label>
                  <Input
                    id="retention-months"
                    dir="ltr"
                    inputMode="numeric"
                    value={retentionMonths}
                    onChange={(event) => setRetentionMonths(event.target.value)}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    بازه مجاز: ۱ تا ۱۲۰ ماه
                    {settings?.updatedAt
                      ? ` · آخرین به‌روزرسانی: ${formatDate(settings.updatedAt)}`
                      : ""}
                  </p>
                </div>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <History className="size-4 text-brand" />
              مواردی که ثبت می‌شوند
            </h3>
            <p className="mb-4 text-xs text-muted-foreground">
              هر مورد یک خط جزییات فارسی در تاریخچه ثبت می‌کند. تیک هر مورد را
              بردارید تا دیگر ثبت نشود؛ دسته‌ها را می‌توانید یک‌جا روشن/خاموش
              کنید.
            </p>
            {loading ? (
              <div className="flex justify-center py-8 text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
              </div>
            ) : !catalog ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                فهرست موارد ثبت در دسترس نیست.
              </p>
            ) : (
              <div className="space-y-4">
                {catalog.categories.map((category) => {
                  const actions = catalog.actions.filter(
                    (item) => item.category === category.key,
                  );
                  const categoryEnabled = !disabledCategories.includes(
                    category.key,
                  );
                  return (
                    <div
                      key={category.key}
                      className="rounded-xl border border-border p-3"
                    >
                      <label className="flex cursor-pointer items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={categoryEnabled}
                          onChange={(event) => {
                            const enabled = event.target.checked;
                            setCategoryEnabled(category.key, enabled);
                            if (actions.length > 0) {
                              setCategoryActionsEnabled(
                                actions.map((item) => item.key),
                                enabled,
                              );
                            }
                          }}
                        />
                        <span>
                          <span className="block text-sm font-semibold">
                            {category.label}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {category.description}
                          </span>
                        </span>
                      </label>

                      {actions.length > 0 ? (
                        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-border/60 pt-3 sm:grid-cols-2">
                          {actions.map((action) => {
                            const enabled =
                              categoryEnabled &&
                              actionEnabled(action.key);
                            return (
                              <label
                                key={action.key}
                                className={
                                  categoryEnabled
                                    ? "flex cursor-pointer items-start gap-2"
                                    : "flex cursor-not-allowed items-start gap-2 opacity-50"
                                }
                              >
                                <input
                                  type="checkbox"
                                  className="mt-0.5"
                                  checked={enabled}
                                  disabled={!categoryEnabled}
                                  onChange={() => toggleAction(action.key)}
                                />
                                <span>
                                  <span className="block text-xs font-medium">
                                    {action.label}
                                  </span>
                                  <span className="block text-[11px] text-muted-foreground">
                                    {action.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                disabled={busy || loading}
                onClick={() => void saveSettings()}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <History className="size-4" />
                )}
                ذخیره تنظیمات
              </Button>
              <Button
                variant="outline"
                disabled={busy || loading}
                onClick={() => void runCleanup()}
              >
                <Trash2 className="size-4" />
                پاک‌سازی فوری رکوردهای قدیمی
              </Button>
            </div>
          </Card>
        </div>
      )}
    </PanelLayout>
  );
}

function FragmentRow({
  row,
  actionLabel,
  expanded,
  onToggle,
  details,
}: {
  row: AuditLogData;
  actionLabel: string | null;
  expanded: boolean;
  onToggle: () => void;
  details: React.ReactNode;
}) {
  return (
    <>
      <tr className="border-b border-border/60 align-top">
        <td
          data-label="زمان"
          className="whitespace-nowrap p-2 text-xs text-muted-foreground"
        >
          {formatDate(row.createdAt)}
        </td>
        <td data-label="دسته" className="p-2">
          <Badge variant={CATEGORY_VARIANTS[row.category]}>
            {CATEGORY_LABELS[row.category]}
          </Badge>
        </td>
        <td data-label="اقدام" className="p-2">
          {actionLabel ? (
            <p className="text-xs font-medium">{actionLabel}</p>
          ) : null}
          <code dir="ltr" className="text-[11px] text-muted-foreground">
            {row.action}
          </code>
        </td>
        <td data-label="خلاصه" className="p-2">
          <p className="max-w-[320px] text-xs leading-5">{row.summary}</p>
        </td>
        <td data-label="کاربر" className="p-2 text-xs">
          <p className="font-medium">{row.actorLabel ?? "—"}</p>
          {row.actorRole ? (
            <p className="text-[11px] text-muted-foreground">{row.actorRole}</p>
          ) : null}
        </td>
        <td data-label="هدف" className="p-2 text-xs">
          <p>{row.targetLabel ?? "—"}</p>
          {row.targetType ? (
            <p className="text-[11px] text-muted-foreground">
              {row.targetType}
            </p>
          ) : null}
        </td>
        <td data-label="" className="p-2">
          <button
            type="button"
            onClick={onToggle}
            aria-label="نمایش جزئیات"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {expanded ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </button>
        </td>
      </tr>
      {expanded ? details : null}
    </>
  );
}

export default function AdminAuditLogPage() {
  return (
    <AdminGate>
      <AdminAuditLog />
    </AdminGate>
  );
}
