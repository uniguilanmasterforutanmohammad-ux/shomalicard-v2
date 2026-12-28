"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Megaphone,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { BannerPreview } from "@/components/business/banner-ad-card";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  apiRequest,
  type AdminBannerAdData,
  type AdminBannerAdsResponse,
  type BannerAdSettingsData,
  type BannerAdStatus,
  type BannerPricingPreviewData,
  type BannerPromptTemplateData,
} from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

type AdminTab = "ads" | "prompts" | "settings";

const statusLabels: Record<BannerAdStatus, string> = {
  DRAFT: "در انتظار پرداخت",
  PAID: "پرداخت‌شده (آماده ساخت)",
  PENDING_REVIEW: "در انتظار بررسی",
  ACTIVE: "فعال",
  REJECTED: "ردشده",
  EXPIRED: "منقضی‌شده",
  CANCELED: "لغوشده",
};

const statusVariants: Record<
  BannerAdStatus,
  "default" | "brand" | "success" | "warning" | "danger" | "outline"
> = {
  DRAFT: "outline",
  PAID: "brand",
  PENDING_REVIEW: "warning",
  ACTIVE: "success",
  REJECTED: "danger",
  EXPIRED: "default",
  CANCELED: "default",
};

const paymentMethodLabels: Record<string, string> = {
  GATEWAY: "پرداخت آنلاین",
  WALLET: "کیف پول",
  FREE: "رایگان",
};

interface SettingsForm {
  isEnabled: boolean;
  price: string;
  durationDays: string;
  insertEvery: string;
}

interface PromptForm {
  title: string;
  description: string;
  promptTemplate: string;
  sampleImageUrl: string;
  defaultPrimaryColor: string;
  defaultSecondaryColor: string;
  isActive: boolean;
  sortOrder: string;
}

interface AdEditForm {
  title: string;
  ctaLabel: string;
  targetUrl: string;
  html: string;
}

const emptyPromptForm: PromptForm = {
  title: "",
  description: "",
  promptTemplate: "",
  sampleImageUrl: "",
  defaultPrimaryColor: "#0a66c2",
  defaultSecondaryColor: "#eaf2ff",
  isActive: true,
  sortOrder: "0",
};

function formatDate(value?: string | null): string {
  if (!value) {
    return "—";
  }
  return new Date(value).toLocaleDateString("fa-IR");
}

function formatUsd(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  if (value === 0) {
    return "$0";
  }
  if (value < 0.000001) {
    return `$${value.toFixed(9).replace(/0+$/, "")}`;
  }
  return `$${value.toFixed(6).replace(/0+$/, "")}`;
}

function formatNumber(value: number): string {
  return fa(new Intl.NumberFormat("en-US").format(value).replace(/,/g, "٬"));
}

function ctrOf(ad: AdminBannerAdData): number {
  if (ad.impressionCount <= 0) {
    return 0;
  }
  return Math.round((ad.clickCount / ad.impressionCount) * 1000) / 10;
}

function AdminBannerAdsContent() {
  const [tab, setTab] = useState<AdminTab>("ads");
  const [ads, setAds] = useState<AdminBannerAdsResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [settings, setSettings] = useState<BannerAdSettingsData | null>(null);
  const [settingsForm, setSettingsForm] = useState<SettingsForm>({
    isEnabled: true,
    price: "150000",
    durationDays: "7",
    insertEvery: "5",
  });
  const [prompts, setPrompts] = useState<BannerPromptTemplateData[]>([]);
  const [promptForm, setPromptForm] = useState<PromptForm>(emptyPromptForm);
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adEditForm, setAdEditForm] = useState<AdEditForm>({
    title: "",
    ctaLabel: "",
    targetUrl: "",
    html: "",
  });
  const [approveDurations, setApproveDurations] = useState<
    Record<string, string>
  >({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>(
    {},
  );
  const [loadingAds, setLoadingAds] = useState(true);
  const [loadingPrompts, setLoadingPrompts] = useState(true);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [pricing, setPricing] = useState<BannerPricingPreviewData | null>(
    null,
  );
  const [loadingPricing, setLoadingPricing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAds = useCallback(async () => {
    setLoadingAds(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "20",
      });
      if (statusFilter) {
        params.set("status", statusFilter);
      }
      const data = await apiRequest<AdminBannerAdsResponse>(
        `/admin/banner-ads?${params.toString()}`,
      );
      setAds(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoadingAds(false);
    }
  }, [page, statusFilter]);

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const data = await apiRequest<BannerAdSettingsData>(
        "/admin/banner-ads/settings",
      );
      setSettings(data);
      setSettingsForm({
        isEnabled: data.isEnabled,
        price: String(data.price),
        durationDays: String(data.durationDays),
        insertEvery: String(data.insertEvery),
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  const loadPricing = useCallback(async (forceRefresh = false) => {
    setLoadingPricing(true);
    try {
      const data = await apiRequest<BannerPricingPreviewData>(
        forceRefresh
          ? "/admin/banner-ads/pricing/refresh"
          : "/admin/banner-ads/pricing",
        forceRefresh ? { method: "POST" } : undefined,
      );
      setPricing(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoadingPricing(false);
    }
  }, []);

  const loadPrompts = useCallback(async () => {
    setLoadingPrompts(true);
    try {
      const data = await apiRequest<BannerPromptTemplateData[]>(
        "/admin/banner-ads/prompts",
      );
      setPrompts(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoadingPrompts(false);
    }
  }, []);

  useEffect(() => {
    void loadAds();
  }, [loadAds]);

  useEffect(() => {
    void loadSettings();
    void loadPrompts();
    void loadPricing();
  }, [loadPrompts, loadSettings, loadPricing]);

  function startEditAd(ad: AdminBannerAdData) {
    setEditingAdId(ad.id);
    setAdEditForm({
      title: ad.title,
      ctaLabel: ad.ctaLabel ?? "",
      targetUrl: ad.targetUrl ?? "",
      html: ad.html,
    });
  }

  async function saveAdEdit(ad: AdminBannerAdData) {
    setBusy(`edit:${ad.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/banner-ads/${ad.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: adEditForm.title.trim(),
          ctaLabel: adEditForm.ctaLabel.trim(),
          targetUrl: adEditForm.targetUrl.trim(),
          html: adEditForm.html,
        }),
      });
      setEditingAdId(null);
      setNotice("ویرایش بنر ذخیره شد.");
      await loadAds();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function approveAd(ad: AdminBannerAdData) {
    const durationDays = Number(
      approveDurations[ad.id] ?? settings?.durationDays ?? ad.durationDays,
    );
    setBusy(`approve:${ad.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/banner-ads/${ad.id}/approve`, {
        method: "POST",
        body: JSON.stringify({ durationDays }),
      });
      setNotice("بنر تأیید و فعال شد.");
      await loadAds();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function rejectAd(ad: AdminBannerAdData) {
    const reason = (rejectReasons[ad.id] ?? "").trim();
    if (reason.length < 2) {
      setError("دلیل رد بنر را وارد کنید.");
      return;
    }
    setBusy(`reject:${ad.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/banner-ads/${ad.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setNotice("بنر رد شد و مبلغ پرداختی به کیف پول کاربر بازگشت.");
      await loadAds();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function saveSettings() {
    setBusy("settings");
    setError("");
    setNotice("");
    try {
      await apiRequest("/admin/banner-ads/settings", {
        method: "PATCH",
        body: JSON.stringify({
          isEnabled: settingsForm.isEnabled,
          price: Number(settingsForm.price) || 0,
          durationDays: Number(settingsForm.durationDays) || 1,
          insertEvery: Number(settingsForm.insertEvery) || 1,
        }),
      });
      setNotice("تنظیمات بنر تبلیغاتی ذخیره شد.");
      await loadSettings();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function resetPromptForm() {
    setEditingPromptId(null);
    setPromptForm(emptyPromptForm);
  }

  function editPrompt(prompt: BannerPromptTemplateData) {
    setEditingPromptId(prompt.id);
    setPromptForm({
      title: prompt.title,
      description: prompt.description ?? "",
      promptTemplate: prompt.promptTemplate,
      sampleImageUrl: prompt.sampleImageUrl ?? "",
      defaultPrimaryColor: prompt.defaultPrimaryColor,
      defaultSecondaryColor: prompt.defaultSecondaryColor,
      isActive: prompt.isActive,
      sortOrder: String(prompt.sortOrder),
    });
  }

  async function savePrompt() {
    setBusy("prompt");
    setError("");
    setNotice("");
    try {
      const payload = {
        title: promptForm.title.trim(),
        description: promptForm.description.trim(),
        promptTemplate: promptForm.promptTemplate.trim(),
        sampleImageUrl: promptForm.sampleImageUrl.trim(),
        defaultPrimaryColor: promptForm.defaultPrimaryColor,
        defaultSecondaryColor: promptForm.defaultSecondaryColor,
        isActive: promptForm.isActive,
        sortOrder: Number(promptForm.sortOrder) || 0,
      };
      if (editingPromptId) {
        await apiRequest(`/admin/banner-ads/prompts/${editingPromptId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice("پرامپت ویرایش شد.");
      } else {
        await apiRequest("/admin/banner-ads/prompts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice("پرامپت جدید اضافه شد.");
      }
      resetPromptForm();
      await loadPrompts();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function deletePrompt(prompt: BannerPromptTemplateData) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`پرامپت «${prompt.title}» حذف/غیرفعال شود؟`)
    ) {
      return;
    }
    setBusy(`prompt-delete:${prompt.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/banner-ads/prompts/${prompt.id}`, {
        method: "DELETE",
      });
      setNotice("پرامپت حذف یا غیرفعال شد.");
      if (editingPromptId === prompt.id) {
        resetPromptForm();
      }
      await loadPrompts();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="بنرهای تبلیغاتی"
      subtitle="بررسی و تأیید بنرها، مدیریت پرامپت‌ها و تنظیمات نمایش هدفمند"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-5 flex flex-wrap gap-1 rounded-xl border border-border bg-muted/30 p-1">
        {(
          [
            { key: "ads", label: "بنرها و بررسی", icon: Megaphone },
            { key: "prompts", label: "پرامپت‌ها", icon: Sparkles },
            {
              key: "settings",
              label: "تنظیمات و قیمت‌گذاری",
              icon: Settings,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={
                tab === item.key
                  ? "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-background px-3 py-2 text-xs font-medium text-foreground shadow-sm"
                  : "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              }
            >
              <Icon className="size-4" />
              {item.label}
            </button>
          );
        })}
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

      {tab === "ads" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">در انتظار بررسی</p>
              <p className="mt-1 text-xl font-bold">
                {fa(ads?.stats.pendingReview ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                پرداخت‌شده (آماده ساخت)
              </p>
              <p className="mt-1 text-xl font-bold">
                {fa(ads?.stats.paid ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">بنرهای فعال</p>
              <p className="mt-1 text-xl font-bold">
                {fa(ads?.stats.active ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">کل نمایش</p>
              <p className="mt-1 text-xl font-bold">
                {fa(ads?.stats.impressions ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">کل کلیک</p>
              <p className="mt-1 text-xl font-bold">
                {fa(ads?.stats.clicks ?? 0)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">نرخ کلیک</p>
              <p className="mt-1 text-xl font-bold">
                {fa(ads?.stats.ctr ?? 0)}٪
              </p>
            </Card>
          </div>

          <Card className="p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-56">
                <Label htmlFor="banner-status-filter">وضعیت</Label>
                <Select
                  id="banner-status-filter"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">همه وضعیت‌ها</option>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                variant="outline"
                onClick={() => void loadAds()}
                loading={loadingAds}
              >
                بروزرسانی
              </Button>
            </div>
          </Card>

          {loadingAds ? (
            <div className="flex justify-center py-12 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : ads && ads.items.length > 0 ? (
            <>
              <div className="space-y-4">
                {ads.items.map((ad) => {
                  const editing = editingAdId === ad.id;
                  return (
                    <Card key={ad.id} className="p-4">
                      <div className="grid gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
                        {ad.html ? (
                          <BannerPreview html={ad.html} title={ad.title} />
                        ) : (
                          <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 p-3 text-center text-xs text-muted-foreground">
                            <Megaphone
                              className="size-6"
                              strokeWidth={1.75}
                            />
                            {ad.status === "PAID"
                              ? "پرداخت‌شده؛ آماده ساخت با هوش مصنوعی"
                              : "در انتظار پرداخت؛ پیش‌نمایش پس از ساخت"}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-semibold">{ad.title}</h3>
                                <Badge variant={statusVariants[ad.status]}>
                                  {statusLabels[ad.status]}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {ad.business.name} ·{" "}
                                {ad.business.owner.fullName}
                                {ad.business.owner.phone
                                  ? ` · ${ad.business.owner.phone}`
                                  : ""}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                editing
                                  ? setEditingAdId(null)
                                  : startEditAd(ad)
                              }
                            >
                              {editing ? (
                                <>
                                  <X className="size-4" />
                                  بستن
                                </>
                              ) : (
                                "ویرایش"
                              )}
                            </Button>
                          </div>

                          <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 xl:grid-cols-4">
                            <span>
                              هدف: {ad.city?.name ?? "—"} /{" "}
                              {ad.category?.name ?? "—"}
                            </span>
                            <span>
                              مبلغ:{" "}
                              {ad.price <= 0
                                ? "رایگان"
                                : formatToman(ad.price)}
                            </span>
                            <span>
                              روش پرداخت:{" "}
                              {paymentMethodLabels[ad.paymentMethod] ??
                                ad.paymentMethod}
                            </span>
                            <span>
                              مدت: {fa(ad.durationDays)} روز
                            </span>
                            <span>
                              نمایش: {fa(ad.impressionCount)}
                            </span>
                            <span>کلیک: {fa(ad.clickCount)}</span>
                            <span>نرخ کلیک: {fa(ctrOf(ad))}٪</span>
                            <span>
                              ایجاد: {formatDate(ad.createdAt)}
                            </span>
                          </div>

                          {ad.estimatedCostToman != null ||
                          ad.actualCostToman != null ? (
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                              {ad.estimatedCostToman != null ? (
                                <span>
                                  برآورد:{" "}
                                  {fa(ad.estimatedPromptTokens ?? 0)} /{" "}
                                  {fa(ad.estimatedCompletionTokens ?? 0)} توکن
                                  ·{" "}
                                  {formatToman(ad.estimatedCostToman)}
                                  {ad.estimatedCostUsd != null
                                    ? ` (${formatUsd(ad.estimatedCostUsd)})`
                                    : ""}
                                </span>
                              ) : null}
                              {ad.actualCostToman != null ? (
                                <span>
                                  مصرف واقعی:{" "}
                                  {fa(ad.actualPromptTokens ?? 0)} /{" "}
                                  {fa(ad.actualCompletionTokens ?? 0)} توکن ·{" "}
                                  {formatToman(ad.actualCostToman)}
                                  {ad.actualCostUsd != null
                                    ? ` (${formatUsd(ad.actualCostUsd)})`
                                    : ""}
                                </span>
                              ) : null}
                            </div>
                          ) : null}

                          {ad.rejectionReason ? (
                            <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
                              دلیل رد: {ad.rejectionReason}
                              {ad.refundedAt
                                ? " · مبلغ به کیف پول کاربر بازگشت."
                                : ""}
                            </p>
                          ) : null}

                          {editing ? (
                            <div className="mt-4 space-y-3 rounded-xl border border-border bg-muted/30 p-3">
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                  <Label htmlFor={`ad-title-${ad.id}`}>
                                    عنوان
                                  </Label>
                                  <Input
                                    id={`ad-title-${ad.id}`}
                                    value={adEditForm.title}
                                    onChange={(event) =>
                                      setAdEditForm((current) => ({
                                        ...current,
                                        title: event.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                <div>
                                  <Label htmlFor={`ad-cta-${ad.id}`}>
                                    متن دکمه
                                  </Label>
                                  <Input
                                    id={`ad-cta-${ad.id}`}
                                    value={adEditForm.ctaLabel}
                                    onChange={(event) =>
                                      setAdEditForm((current) => ({
                                        ...current,
                                        ctaLabel: event.target.value,
                                      }))
                                    }
                                  />
                                </div>
                              </div>
                              <div>
                                <Label htmlFor={`ad-target-${ad.id}`}>
                                  آدرس مقصد
                                </Label>
                                <Input
                                  id={`ad-target-${ad.id}`}
                                  dir="ltr"
                                  value={adEditForm.targetUrl}
                                  onChange={(event) =>
                                    setAdEditForm((current) => ({
                                      ...current,
                                      targetUrl: event.target.value,
                                    }))
                                  }
                                />
                              </div>
                              <div>
                                <Label htmlFor={`ad-html-${ad.id}`}>
                                  کد HTML/CSS
                                </Label>
                                <Textarea
                                  id={`ad-html-${ad.id}`}
                                  dir="ltr"
                                  value={adEditForm.html}
                                  onChange={(event) =>
                                    setAdEditForm((current) => ({
                                      ...current,
                                      html: event.target.value,
                                    }))
                                  }
                                  className="min-h-44 font-mono text-xs"
                                  spellCheck={false}
                                />
                              </div>
                              <Button
                                size="sm"
                                onClick={() => void saveAdEdit(ad)}
                                loading={busy === `edit:${ad.id}`}
                              >
                                <Save className="size-4" />
                                ذخیره ویرایش
                              </Button>
                            </div>
                          ) : null}

                          {ad.status === "PENDING_REVIEW" ? (
                            <div className="mt-4 grid gap-3 rounded-xl border border-warning/40 bg-warning/5 p-3 lg:grid-cols-2">
                              <div className="space-y-2">
                                <Label htmlFor={`approve-duration-${ad.id}`}>
                                  مدت نمایش پس از تأیید (روز)
                                </Label>
                                <div className="flex gap-2">
                                  <Input
                                    id={`approve-duration-${ad.id}`}
                                    dir="ltr"
                                    inputMode="numeric"
                                    value={
                                      approveDurations[ad.id] ??
                                      String(
                                        settings?.durationDays ??
                                          ad.durationDays,
                                      )
                                    }
                                    onChange={(event) =>
                                      setApproveDurations((current) => ({
                                        ...current,
                                        [ad.id]: event.target.value,
                                      }))
                                    }
                                  />
                                  <Button
                                    onClick={() => void approveAd(ad)}
                                    loading={busy === `approve:${ad.id}`}
                                  >
                                    <Check className="size-4" />
                                    تأیید و فعال‌سازی
                                  </Button>
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor={`reject-reason-${ad.id}`}>
                                  دلیل رد (مبلغ به کیف پول کاربر برمی‌گردد)
                                </Label>
                                <div className="flex gap-2">
                                  <Input
                                    id={`reject-reason-${ad.id}`}
                                    value={rejectReasons[ad.id] ?? ""}
                                    onChange={(event) =>
                                      setRejectReasons((current) => ({
                                        ...current,
                                        [ad.id]: event.target.value,
                                      }))
                                    }
                                    placeholder="مثلاً محتوای نامناسب"
                                  />
                                  <Button
                                    variant="danger"
                                    onClick={() => void rejectAd(ad)}
                                    loading={busy === `reject:${ad.id}`}
                                  >
                                    رد بنر
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
              <Pagination
                page={ads.page}
                pageSize={ads.pageSize}
                total={ads.total}
                onPageChange={setPage}
                disabled={loadingAds}
              />
            </>
          ) : (
            <Card className="px-6 py-12 text-center text-sm text-muted-foreground">
              بنری با این فیلتر پیدا نشد.
            </Card>
          )}
        </div>
      ) : null}

      {tab === "prompts" ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <Card>
            <CardHeader>
              <CardTitle>
                {editingPromptId ? "ویرایش پرامپت" : "افزودن پرامپت جدید"}
              </CardTitle>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                پرامپت‌ها در پنل کاربر به‌صورت نمونه قابل انتخاب هستند. از
                متغیرهایی مثل {"{businessName}"}، {"{cityName}"}،{" "}
                {"{topic}"} و {"{slogan}"} استفاده کنید.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label htmlFor="prompt-title">عنوان</Label>
                <Input
                  id="prompt-title"
                  value={promptForm.title}
                  onChange={(event) =>
                    setPromptForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="prompt-description">توضیح کوتاه</Label>
                <Input
                  id="prompt-description"
                  value={promptForm.description}
                  onChange={(event) =>
                    setPromptForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="prompt-template">متن پرامپت</Label>
                <Textarea
                  id="prompt-template"
                  value={promptForm.promptTemplate}
                  onChange={(event) =>
                    setPromptForm((current) => ({
                      ...current,
                      promptTemplate: event.target.value,
                    }))
                  }
                  className="min-h-52"
                />
              </div>
              <ImageUpload
                label="تصویر نمونه"
                value={promptForm.sampleImageUrl || null}
                onChange={(url) =>
                  setPromptForm((current) => ({
                    ...current,
                    sampleImageUrl: url ?? "",
                  }))
                }
              />
              <div>
                <Label htmlFor="prompt-sample-url">
                  آدرس تصویر نمونه (اختیاری)
                </Label>
                <Input
                  id="prompt-sample-url"
                  dir="ltr"
                  value={promptForm.sampleImageUrl}
                  onChange={(event) =>
                    setPromptForm((current) => ({
                      ...current,
                      sampleImageUrl: event.target.value,
                    }))
                  }
                  placeholder="/banner-samples/offer-blue.svg"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="prompt-primary">رنگ اصلی پیش‌فرض</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="انتخاب رنگ اصلی پیش‌فرض"
                      value={promptForm.defaultPrimaryColor}
                      onChange={(event) =>
                        setPromptForm((current) => ({
                          ...current,
                          defaultPrimaryColor: event.target.value,
                        }))
                      }
                      className="h-11 w-14 cursor-pointer rounded-xl border border-border bg-background p-1"
                    />
                    <Input
                      id="prompt-primary"
                      dir="ltr"
                      value={promptForm.defaultPrimaryColor}
                      onChange={(event) =>
                        setPromptForm((current) => ({
                          ...current,
                          defaultPrimaryColor: event.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="prompt-secondary">رنگ مکمل پیش‌فرض</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="انتخاب رنگ مکمل پیش‌فرض"
                      value={promptForm.defaultSecondaryColor}
                      onChange={(event) =>
                        setPromptForm((current) => ({
                          ...current,
                          defaultSecondaryColor: event.target.value,
                        }))
                      }
                      className="h-11 w-14 cursor-pointer rounded-xl border border-border bg-background p-1"
                    />
                    <Input
                      id="prompt-secondary"
                      dir="ltr"
                      value={promptForm.defaultSecondaryColor}
                      onChange={(event) =>
                        setPromptForm((current) => ({
                          ...current,
                          defaultSecondaryColor: event.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="prompt-sort">ترتیب نمایش</Label>
                  <Input
                    id="prompt-sort"
                    dir="ltr"
                    inputMode="numeric"
                    value={promptForm.sortOrder}
                    onChange={(event) =>
                      setPromptForm((current) => ({
                        ...current,
                        sortOrder: event.target.value,
                      }))
                    }
                  />
                </div>
                <label className="mt-7 flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={promptForm.isActive}
                    onChange={(event) =>
                      setPromptForm((current) => ({
                        ...current,
                        isActive: event.target.checked,
                      }))
                    }
                  />
                  فعال در پنل کاربر
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => void savePrompt()}
                  loading={busy === "prompt"}
                >
                  <Save className="size-4" />
                  {editingPromptId ? "ذخیره ویرایش" : "افزودن پرامپت"}
                </Button>
                {editingPromptId ? (
                  <Button variant="outline" onClick={resetPromptForm}>
                    انصراف
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {loadingPrompts ? (
              <div className="flex justify-center py-12 text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
              </div>
            ) : prompts.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted-foreground">
                هنوز پرامپتی ثبت نشده است.
              </Card>
            ) : (
              prompts.map((prompt) => (
                <Card key={prompt.id} className="p-4">
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
                    {prompt.sampleImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={prompt.sampleImageUrl}
                        alt={prompt.title}
                        width={900}
                        height={300}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[3/1] w-full rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[3/1] items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Megaphone className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{prompt.title}</h3>
                        <Badge
                          variant={prompt.isActive ? "success" : "default"}
                        >
                          {prompt.isActive ? "فعال" : "غیرفعال"}
                        </Badge>
                        <Badge variant="outline">
                          ترتیب {fa(prompt.sortOrder)}
                        </Badge>
                      </div>
                      {prompt.description ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {prompt.description}
                        </p>
                      ) : null}
                      <p className="mt-2 line-clamp-3 text-xs leading-5 text-muted-foreground">
                        {prompt.promptTemplate}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => editPrompt(prompt)}
                        >
                          ویرایش
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => void deletePrompt(prompt)}
                          loading={busy === `prompt-delete:${prompt.id}`}
                        >
                          <Trash2 className="size-4" />
                          حذف
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "settings" ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader>
              <CardTitle>تنظیمات نمایش بنر تبلیغاتی</CardTitle>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                حداقل قیمت ساخت، مدت نمایش و فاصله قرارگیری بنر در لیست‌ها را
                تعیین کنید.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingSettings ? (
                <div className="flex justify-center py-8 text-muted-foreground">
                  <Loader2 className="size-6 animate-spin" />
                </div>
              ) : (
                <>
                  <label className="flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={settingsForm.isEnabled}
                      onChange={(event) =>
                        setSettingsForm((current) => ({
                          ...current,
                          isEnabled: event.target.checked,
                        }))
                      }
                    />
                    سامانه بنر تبلیغاتی فعال باشد
                  </label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="banner-setting-price">
                        حداقل قیمت ساخت بنر (تومان)
                      </Label>
                      <Input
                        id="banner-setting-price"
                        dir="ltr"
                        inputMode="numeric"
                        value={settingsForm.price}
                        onChange={(event) =>
                          setSettingsForm((current) => ({
                            ...current,
                            price: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="banner-setting-duration">
                        مدت نمایش پیش‌فرض (روز)
                      </Label>
                      <Input
                        id="banner-setting-duration"
                        dir="ltr"
                        inputMode="numeric"
                        value={settingsForm.durationDays}
                        onChange={(event) =>
                          setSettingsForm((current) => ({
                            ...current,
                            durationDays: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="banner-setting-interval">
                        نمایش بعد از هر چند کارت
                      </Label>
                      <Input
                        id="banner-setting-interval"
                        dir="ltr"
                        inputMode="numeric"
                        value={settingsForm.insertEvery}
                        onChange={(event) =>
                          setSettingsForm((current) => ({
                            ...current,
                            insertEvery: event.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                  <p className="rounded-xl border border-border bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
                    قیمت نهایی هر ساخت برابر است با بیشترین مقدار بین «حداقل
                    قیمت» بالا و «هزینه توکن‌های مصرفی × نرخ روز دلار». اگر
                    هزینه توکن‌ها از حداقل قیمت بیشتر شود، همان هزینه محاسبه
                    می‌شود.
                  </p>
                  {settings ? (
                    <p className="text-xs text-muted-foreground">
                      آخرین بروزرسانی تنظیمات:{" "}
                      {new Date(settings.updatedAt).toLocaleString("fa-IR")}
                    </p>
                  ) : null}
                  <Button
                    onClick={() => void saveSettings()}
                    loading={busy === "settings"}
                  >
                    <Save className="size-4" />
                    ذخیره تنظیمات
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>قیمت‌گذاری هوشمند ساخت بنر</CardTitle>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    نرخ روز دلار از TGJU و قیمت توکن‌های مدل فعال از چابکان
                    خوانده می‌شود.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void loadPricing(true)}
                  loading={loadingPricing}
                >
                  <RefreshCw className="size-4" />
                  بروزرسانی نرخ
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingPricing && !pricing ? (
                <div className="flex justify-center py-8 text-muted-foreground">
                  <Loader2 className="size-6 animate-spin" />
                </div>
              ) : pricing ? (
                <>
                  <div className="rounded-xl border border-brand/30 bg-brand/5 p-3">
                    <p className="flex items-center justify-between gap-2 text-sm">
                      <span className="text-muted-foreground">
                        قیمت نهایی هر ساخت (برآورد نمونه)
                      </span>
                      <strong>
                        {formatToman(pricing.estimate.finalPrice)}
                      </strong>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      حداقل قیمت ادمین:{" "}
                      {formatToman(pricing.estimate.minPrice)} · هزینه توکن‌ها:{" "}
                      {formatToman(pricing.estimate.costToman)}
                    </p>
                  </div>
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    <p className="flex items-center justify-between gap-2">
                      <span>نرخ روز دلار (تومان)</span>
                      <span>
                        {formatToman(pricing.estimate.usdRate.rateToman)}
                        {pricing.estimate.usdRate.source === "DB_FALLBACK"
                          ? " (ذخیره‌شده)"
                          : ""}
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>نرخ دلار (ریال)</span>
                      <span>
                        {formatNumber(pricing.estimate.usdRate.rateRial)} ریال
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>مدل فعال</span>
                      <span>{pricing.model.displayName}</span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>شناسه مدل</span>
                      <span dir="ltr">{pricing.model.modelId}</span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>قیمت هر توکن ورودی (دلار)</span>
                      <span dir="ltr">
                        {formatUsd(
                          pricing.estimate.modelPricing.promptPriceUsd,
                        )}
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>قیمت هر توکن خروجی (دلار)</span>
                      <span dir="ltr">
                        {formatUsd(
                          pricing.estimate.modelPricing.completionPriceUsd,
                        )}
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>برآورد توکن ورودی / خروجی</span>
                      <span dir="ltr">
                        {fa(pricing.estimate.promptTokens)} /{" "}
                        {fa(pricing.estimate.completionTokens)}
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>هزینه دلاری برآوردی</span>
                      <span dir="ltr">
                        {formatUsd(pricing.estimate.costUsd)}
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>هزینه تومانی برآوردی</span>
                      <span>{formatToman(pricing.estimate.costToman)}</span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span>آخرین بروزرسانی نرخ دلار</span>
                      <span>
                        {new Date(
                          pricing.estimate.usdRate.fetchedAt,
                        ).toLocaleString("fa-IR")}
                      </span>
                    </p>
                  </div>
                  <p className="rounded-xl border border-border bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
                    ابتدا هزینه پرامپت به‌صورت برآوردی از قیمت توکن‌های چابکان
                    و نرخ روز دلار محاسبه می‌شود. کاربر ابتدا این مبلغ را
                    پرداخت می‌کند و سپس درخواست ساخت بنر به چابکان ارسال
                    می‌شود.
                  </p>
                </>
              ) : (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  اطلاعات قیمت‌گذاری دریافت نشد.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </PanelLayout>
  );
}

export default function AdminBannerAdsPage() {
  return (
    <AdminGate>
      <AdminBannerAdsContent />
    </AdminGate>
  );
}
