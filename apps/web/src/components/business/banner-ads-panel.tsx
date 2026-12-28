"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Loader2,
  Megaphone,
  MousePointerClick,
  RefreshCw,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { BannerPreview } from "./banner-ad-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import {
  apiRequest,
  type BannerAdData,
  type BannerAdPayResponse,
  type BannerAdQuoteData,
  type BannerAdStatus,
  type BannerAdWorkspaceData,
  type BannerPromptTemplateData,
  type CategoryData,
  type CityData,
} from "@/lib/api";
import { cn, fa, formatToman } from "@/lib/utils";

const statusLabels: Record<BannerAdStatus, string> = {
  DRAFT: "در انتظار پرداخت",
  PAID: "پرداخت‌شده",
  PENDING_REVIEW: "در انتظار تأیید",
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

interface BannerFormState {
  title: string;
  topic: string;
  slogan: string;
  ctaLabel: string;
  targetUrl: string;
  primaryColor: string;
  secondaryColor: string;
  cityId: string;
  categoryId: string;
}

const initialForm: BannerFormState = {
  title: "",
  topic: "",
  slogan: "",
  ctaLabel: "مشاهده",
  targetUrl: "",
  primaryColor: "#0a66c2",
  secondaryColor: "#eaf2ff",
  cityId: "",
  categoryId: "",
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

function ctrOf(ad: BannerAdData): number {
  if (ad.impressionCount <= 0) {
    return 0;
  }
  return Math.round((ad.clickCount / ad.impressionCount) * 1000) / 10;
}

export function BannerAdsPanel({ businessId }: { businessId: string }) {
  const [workspace, setWorkspace] = useState<BannerAdWorkspaceData | null>(
    null,
  );
  const [cities, setCities] = useState<CityData[]>([]);
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedPromptId, setSelectedPromptId] = useState("");
  const [form, setForm] = useState<BannerFormState>(initialForm);
  const [quote, setQuote] = useState<BannerAdQuoteData | null>(null);
  const [preparedAd, setPreparedAd] = useState<BannerAdData | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [workspaceData, cityList, categoryList] = await Promise.all([
        apiRequest<BannerAdWorkspaceData>(
          `/businesses/mine/${businessId}/banner-ads`,
        ),
        apiRequest<CityData[]>("/cities"),
        apiRequest<CategoryData[]>("/categories"),
      ]);
      setWorkspace(workspaceData);
      setCities(cityList);
      setCategories(categoryList);
      setSelectedPromptId((current) =>
        workspaceData.prompts.some((prompt) => prompt.id === current)
          ? current
          : workspaceData.prompts[0]?.id || "",
      );
      setForm((current) => ({
        ...current,
        cityId: current.cityId || workspaceData.business.cityId || "",
        categoryId:
          current.categoryId || workspaceData.business.categoryId || "",
      }));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateForm(patch: Partial<BannerFormState>) {
    setForm((current) => ({ ...current, ...patch }));
    setQuote(null);
    setPreparedAd(null);
  }

  function selectPrompt(prompt: BannerPromptTemplateData) {
    setSelectedPromptId(prompt.id);
    setQuote(null);
    setPreparedAd(null);
    setForm((current) => ({
      ...current,
      primaryColor: prompt.defaultPrimaryColor,
      secondaryColor: prompt.defaultSecondaryColor,
    }));
  }

  function replaceAd(ad: BannerAdData) {
    setWorkspace((current) =>
      current
        ? {
            ...current,
            ads: current.ads.map((item) => (item.id === ad.id ? ad : item)),
          }
        : current,
    );
  }

  function appendAd(ad: BannerAdData) {
    setWorkspace((current) =>
      current ? { ...current, ads: [ad, ...current.ads] } : current,
    );
  }

  function validateForm(): boolean {
    if (!selectedPromptId) {
      setError("ابتدا یک نمونه تبلیغ انتخاب کنید.");
      return false;
    }
    if (form.title.trim().length < 2) {
      setError("عنوان بنر باید حداقل ۲ کاراکتر باشد.");
      return false;
    }
    if (form.topic.trim().length < 2) {
      setError("موضوع تبلیغ باید حداقل ۲ کاراکتر باشد.");
      return false;
    }
    return true;
  }

  async function estimate() {
    if (!validateForm()) {
      return;
    }
    setBusy("quote");
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<BannerAdQuoteData>(
        `/businesses/mine/${businessId}/banner-ads/quote`,
        {
          method: "POST",
          body: JSON.stringify({
            ...form,
            promptTemplateId: selectedPromptId,
          }),
        },
      );
      setQuote(result);
      setPreparedAd(null);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function prepareOrder(): Promise<BannerAdData | null> {
    if (preparedAd) {
      return preparedAd;
    }
    const ad = await apiRequest<BannerAdData>(
      `/businesses/mine/${businessId}/banner-ads/prepare`,
      {
        method: "POST",
        body: JSON.stringify({
          ...form,
          promptTemplateId: selectedPromptId,
        }),
      },
    );
    appendAd(ad);
    setPreparedAd(ad);
    return ad;
  }

  async function generatePaidAd(ad: BannerAdData) {
    setBusy(`generate:${ad.id}`);
    setError("");
    setNotice("");
    try {
      const generated = await apiRequest<BannerAdData>(
        `/businesses/mine/${businessId}/banner-ads/${ad.id}/generate`,
        { method: "POST" },
      );
      replaceAd(generated);
      setNotice("بنر با هوش مصنوعی ساخته شد و برای بررسی ادمین ارسال شد.");
      return generated;
    } catch (caught) {
      setError((caught as Error).message);
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function payAndGenerate(method: "gateway" | "wallet") {
    if (!validateForm()) {
      return;
    }
    if (!quote) {
      setError("ابتدا هزینه ساخت بنر را برآورد کنید.");
      return;
    }
    setBusy(`pay-new:${method}`);
    setError("");
    setNotice("");
    try {
      const targetAd = await prepareOrder();
      if (!targetAd) {
        return;
      }
      const result = await apiRequest<BannerAdPayResponse>(
        `/businesses/mine/${businessId}/banner-ads/${targetAd.id}/pay`,
        {
          method: "POST",
          body: JSON.stringify({ method }),
        },
      );
      if (result.mode === "gateway" && result.paymentUrl) {
        window.location.assign(result.paymentUrl);
        return;
      }
      if (result.ad) {
        replaceAd(result.ad);
      }
      setPreparedAd(null);
      setQuote(null);
      const paidAd = result.ad ?? targetAd;
      if (paidAd.status === "PAID") {
        await generatePaidAd(paidAd);
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function payExistingDraft(
    ad: BannerAdData,
    method: "gateway" | "wallet",
  ) {
    setBusy(`pay:${ad.id}:${method}`);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<BannerAdPayResponse>(
        `/businesses/mine/${businessId}/banner-ads/${ad.id}/pay`,
        {
          method: "POST",
          body: JSON.stringify({ method }),
        },
      );
      if (result.mode === "gateway" && result.paymentUrl) {
        window.location.assign(result.paymentUrl);
        return;
      }
      if (result.ad) {
        replaceAd(result.ad);
      }
      if (preparedAd?.id === ad.id) {
        setPreparedAd(null);
      }
      const paidAd = result.ad ?? ad;
      if (paidAd.status === "PAID") {
        await generatePaidAd(paidAd);
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function deleteDraft(ad: BannerAdData) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`سفارش «${ad.title}» حذف شود؟`)
    ) {
      return;
    }
    setBusy(`delete:${ad.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(
        `/businesses/mine/${businessId}/banner-ads/${ad.id}`,
        { method: "DELETE" },
      );
      setWorkspace((current) =>
        current
          ? {
              ...current,
              ads: current.ads.filter((item) => item.id !== ad.id),
            }
          : current,
      );
      if (preparedAd?.id === ad.id) {
        setPreparedAd(null);
      }
      setNotice("سفارش پرداخت‌نشده حذف شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (loading && !workspace) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (!workspace) {
    return (
      <Card className="p-6 text-center text-sm text-destructive">
        {error || "اطلاعات بنر تبلیغاتی دریافت نشد."}
      </Card>
    );
  }

  const { business, settings, prompts, ads, ai } = workspace;
  const selectedPrompt = prompts.find(
    (prompt) => prompt.id === selectedPromptId,
  );
  const payDisabled =
    !quote ||
    !quote.aiAvailable ||
    !settings.isEnabled ||
    !selectedPromptId ||
    busy !== null;

  return (
    <div className="space-y-5">
      <Card className="border-brand/30 bg-gradient-to-l from-brand/10 via-card to-card">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-brand/15 p-2.5 text-brand">
              <Megaphone className="size-5" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="font-semibold">بنر تبلیغاتی هدفمند</h2>
              <p className="mt-1 max-w-2xl text-xs leading-6 text-muted-foreground">
                بنر HTML/CSS با هوش مصنوعی چابکان ساخته می‌شود و فقط زمانی در
                لیست‌ها نمایش داده می‌شود که فیلتر شهر و دسته‌بندی کاربر با
                هدف انتخابی شما یکی باشد. هزینه ساخت بر اساس قیمت توکن‌های
                مدل چابکان و نرخ روز دلار محاسبه می‌شود و ساخت بنر فقط پس از
                پرداخت آغاز می‌شود.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load()}
            loading={loading}
          >
            <RefreshCw className="size-4" />
            بروزرسانی
          </Button>
        </CardContent>
        <div className="flex flex-wrap gap-2 border-t border-border px-5 py-3 text-xs">
          <Badge variant="brand">
            {settings.price <= 0
              ? "حداقل قیمت: رایگان"
              : `حداقل قیمت: ${formatToman(settings.price)}`}
          </Badge>
          <Badge variant="outline">
            {fa(settings.durationDays)} روز نمایش
          </Badge>
          <Badge variant="outline">
            بعد از هر {fa(settings.insertEvery)} کارت عادی
          </Badge>
          {ai.model ? (
            <Badge variant="outline">مدل: {ai.model.displayName}</Badge>
          ) : null}
        </div>
      </Card>

      {!settings.isEnabled ? (
        <p className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">
          سامانه بنر تبلیغاتی در حال حاضر توسط ادمین غیرفعال است.
        </p>
      ) : null}
      {!ai.available ? (
        <p className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">
          سرویس هوش مصنوعی چابکان یا مدل فعال آن تنظیم نشده است؛ برای ساخت
          بنر با ادمین تماس بگیرید.
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} />
          {notice}
        </p>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-brand" strokeWidth={1.75} />
              ساخت بنر جدید
            </CardTitle>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              یک نمونه انتخاب کنید، متن‌ها و رنگ‌ها را وارد کنید، هزینه را
              برآورد بگیرید و پس از پرداخت، ساخت بنر با هوش مصنوعی آغاز
              می‌شود.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>نمونه تبلیغ</Label>
              {prompts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                  ادمین هنوز نمونه تبلیغی تعریف نکرده است.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {prompts.map((prompt) => {
                    const selected = prompt.id === selectedPromptId;
                    return (
                      <button
                        key={prompt.id}
                        type="button"
                        onClick={() => selectPrompt(prompt)}
                        className={cn(
                          "overflow-hidden rounded-xl border text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          selected
                            ? "border-brand ring-2 ring-brand/20"
                            : "border-border hover:border-brand/50",
                        )}
                      >
                        {prompt.sampleImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={prompt.sampleImageUrl}
                            alt={prompt.title}
                            width={400}
                            height={400}
                            loading="lazy"
                            decoding="async"
                            className="aspect-square w-full object-cover"
                          />
                        ) : (
                          <span className="flex aspect-square w-full items-center justify-center bg-muted text-muted-foreground">
                            <Megaphone className="size-6" strokeWidth={1.75} />
                          </span>
                        )}
                        <span className="block p-3">
                          <span className="block text-sm font-semibold">
                            {prompt.title}
                          </span>
                          {prompt.description ? (
                            <span className="mt-1 line-clamp-2 block text-xs leading-5 text-muted-foreground">
                              {prompt.description}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="banner-title">عنوان بنر</Label>
                <Input
                  id="banner-title"
                  value={form.title}
                  onChange={(event) =>
                    updateForm({ title: event.target.value })
                  }
                  placeholder="مثلاً پیشنهاد ویژه پاییز"
                  maxLength={80}
                />
              </div>
              <div>
                <Label htmlFor="banner-topic">موضوع تبلیغ</Label>
                <Input
                  id="banner-topic"
                  value={form.topic}
                  onChange={(event) =>
                    updateForm({ topic: event.target.value })
                  }
                  placeholder="مثلاً تخفیف ۲۰ درصدی خدمات"
                  maxLength={120}
                />
              </div>
              <div>
                <Label htmlFor="banner-slogan">شعار تبلیغاتی</Label>
                <Input
                  id="banner-slogan"
                  value={form.slogan}
                  onChange={(event) =>
                    updateForm({ slogan: event.target.value })
                  }
                  placeholder="جمله‌ای کوتاه و به‌یادماندنی"
                  maxLength={160}
                />
              </div>
              <div>
                <Label htmlFor="banner-cta">متن دکمه</Label>
                <Input
                  id="banner-cta"
                  value={form.ctaLabel}
                  onChange={(event) =>
                    updateForm({ ctaLabel: event.target.value })
                  }
                  placeholder="مشاهده"
                  maxLength={40}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="banner-target-url">آدرس مقصد بنر</Label>
              <Input
                id="banner-target-url"
                dir="ltr"
                value={form.targetUrl}
                onChange={(event) =>
                  updateForm({ targetUrl: event.target.value })
                }
                placeholder="/business/... یا https://..."
                maxLength={500}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                لینک روی کل بنر قرار می‌گیرد و کلیک‌ها به‌صورت خودکار ثبت
                می‌شوند.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="banner-primary">رنگ اصلی</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="انتخاب رنگ اصلی"
                    value={form.primaryColor}
                    onChange={(event) =>
                      updateForm({ primaryColor: event.target.value })
                    }
                    className="h-11 w-14 cursor-pointer rounded-xl border border-border bg-background p-1"
                  />
                  <Input
                    id="banner-primary"
                    dir="ltr"
                    value={form.primaryColor}
                    onChange={(event) =>
                      updateForm({ primaryColor: event.target.value })
                    }
                    maxLength={7}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="banner-secondary">رنگ مکمل</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="انتخاب رنگ مکمل"
                    value={form.secondaryColor}
                    onChange={(event) =>
                      updateForm({ secondaryColor: event.target.value })
                    }
                    className="h-11 w-14 cursor-pointer rounded-xl border border-border bg-background p-1"
                  />
                  <Input
                    id="banner-secondary"
                    dir="ltr"
                    value={form.secondaryColor}
                    onChange={(event) =>
                      updateForm({ secondaryColor: event.target.value })
                    }
                    maxLength={7}
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="banner-city">شهر هدف</Label>
                <Select
                  id="banner-city"
                  value={form.cityId}
                  onChange={(event) =>
                    updateForm({ cityId: event.target.value })
                  }
                >
                  <option value="">انتخاب شهر</option>
                  {cities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="banner-category">دسته‌بندی هدف</Label>
                <Select
                  id="banner-category"
                  value={form.categoryId}
                  onChange={(event) =>
                    updateForm({ categoryId: event.target.value })
                  }
                >
                  <option value="">انتخاب دسته‌بندی</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
              اطلاعات کسب‌وکار «{business.name}»
              {business.city ? ` در ${business.city.name}` : ""}
              {business.category ? ` (${business.category.name})` : ""} به‌صورت
              خودکار در پرامپت هوش مصنوعی استفاده می‌شود.
              {business.phone ? ` تلفن: ${business.phone}` : ""}
              {business.address ? ` · آدرس: ${business.address}` : ""}
            </div>

            {quote ? (
              <div className="rounded-xl border border-brand/30 bg-brand/5 p-3 text-sm">
                <p className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    هزینه ساخت بنر
                  </span>
                  <strong>
                    {quote.price <= 0 ? "رایگان" : formatToman(quote.price)}
                  </strong>
                </p>
                <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <p className="flex items-center justify-between gap-2">
                    <span>حداقل قیمت تعیین‌شده ادمین</span>
                    <span>
                      {quote.minPrice <= 0
                        ? "رایگان"
                        : formatToman(quote.minPrice)}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>هزینه برآوردی توکن‌ها</span>
                    <span>{formatToman(quote.estimatedCostToman)}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>نرخ روز دلار</span>
                    <span>{formatToman(quote.usdRateToman)}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>هزینه دلاری برآوردی</span>
                    <span dir="ltr">{formatUsd(quote.estimatedCostUsd)}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>توکن ورودی / خروجی (برآورد)</span>
                    <span dir="ltr">
                      {fa(quote.estimatedPromptTokens)} /{" "}
                      {fa(quote.estimatedCompletionTokens)}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>قیمت هر توکن ورودی / خروجی</span>
                    <span dir="ltr">
                      {formatUsd(quote.promptPriceUsd)} /{" "}
                      {formatUsd(quote.completionPriceUsd)}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>مدت نمایش پس از تأیید</span>
                    <span>{fa(quote.durationDays)} روز</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span>فاصله نمایش در لیست</span>
                    <span>بعد از هر {fa(quote.insertEvery)} کارت</span>
                  </p>
                  {quote.model ? (
                    <p className="flex items-center justify-between gap-2">
                      <span>مدل هوش مصنوعی</span>
                      <span>{quote.model.displayName}</span>
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void estimate()}
                loading={busy === "quote"}
                disabled={!selectedPromptId || !settings.isEnabled}
              >
                برآورد هزینه ساخت بنر
              </Button>
              {quote && quote.price <= 0 ? (
                <Button
                  onClick={() => void payAndGenerate("gateway")}
                  loading={busy === "pay-new:gateway"}
                  disabled={payDisabled}
                >
                  <Sparkles className="size-4" />
                  ساخت بنر (رایگان)
                </Button>
              ) : (
                <>
                  <Button
                    onClick={() => void payAndGenerate("gateway")}
                    loading={busy === "pay-new:gateway"}
                    disabled={payDisabled}
                  >
                    <CreditCard className="size-4" />
                    پرداخت آنلاین و ساخت
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => void payAndGenerate("wallet")}
                    loading={busy === "pay-new:wallet"}
                    disabled={payDisabled}
                  >
                    <Wallet className="size-4" />
                    پرداخت از کیف پول و ساخت
                  </Button>
                </>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              ساخت بنر با هوش مصنوعی فقط پس از پرداخت انجام می‌شود. پس از
              پرداخت آنلاین، به صفحه بازمی‌گردید و دکمه «ساخت بنر با هوش
              مصنوعی» را می‌زنید.
            </p>
            {selectedPrompt ? (
              <p className="text-xs text-muted-foreground">
                نمونه انتخاب‌شده: {selectedPrompt.title}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-5">
          {preparedAd ? (
            <Card className="border-brand/30">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>سفارش در انتظار پرداخت</CardTitle>
                  <Badge variant={statusVariants[preparedAd.status]}>
                    {statusLabels[preparedAd.status]}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm font-medium">{preparedAd.title}</p>
                <p className="text-xs text-muted-foreground">
                  مبلغ قابل پرداخت:{" "}
                  {preparedAd.price <= 0
                    ? "رایگان"
                    : formatToman(preparedAd.price)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {preparedAd.price <= 0 ? (
                    <Button
                      className="flex-1"
                      onClick={() =>
                        void payExistingDraft(preparedAd, "gateway")
                      }
                      loading={busy === `pay:${preparedAd.id}:gateway`}
                    >
                      <Sparkles className="size-4" />
                      ساخت بنر (رایگان)
                    </Button>
                  ) : (
                    <>
                      <Button
                        className="flex-1"
                        onClick={() =>
                          void payExistingDraft(preparedAd, "gateway")
                        }
                        loading={busy === `pay:${preparedAd.id}:gateway`}
                      >
                        <CreditCard className="size-4" />
                        پرداخت آنلاین
                      </Button>
                      <Button
                        className="flex-1"
                        variant="outline"
                        onClick={() =>
                          void payExistingDraft(preparedAd, "wallet")
                        }
                        loading={busy === `pay:${preparedAd.id}:wallet`}
                      >
                        <Wallet className="size-4" />
                        کیف پول
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => void deleteDraft(preparedAd)}
                    loading={busy === `delete:${preparedAd.id}`}
                  >
                    <Trash2 className="size-4" />
                    حذف
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>فرایند ساخت و انتشار</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-6 text-muted-foreground">
                <p className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                    {fa(1)}
                  </span>
                  یک نمونه تبلیغ را انتخاب کنید و متن‌ها، رنگ‌ها، شهر و
                  دسته‌بندی هدف را وارد کنید.
                </p>
                <p className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                    {fa(2)}
                  </span>
                  دکمه «برآورد هزینه ساخت بنر» را بزنید تا هزینه توکن‌ها بر
                  اساس قیمت مدل چابکان و نرخ روز دلار محاسبه شود.
                </p>
                <p className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                    {fa(3)}
                  </span>
                  هزینه را پرداخت کنید (آنلاین یا کیف پول). ساخت بنر با هوش
                  مصنوعی فقط پس از پرداخت آغاز می‌شود.
                </p>
                <p className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                    {fa(4)}
                  </span>
                  بنر ساخته‌شده برای تأیید ادمین ارسال می‌شود و پس از تأیید،
                  به‌صورت تصادفی در جایگاه تعیین‌شده نمایش داده می‌شود.
                </p>
                <p className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                    {fa(5)}
                  </span>
                  در صورت رد شدن بنر، مبلغ پرداختی به کیف پول شما برمی‌گردد.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>بنرهای من</CardTitle>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            وضعیت پرداخت، تأیید، آمار نمایش و کلیک و نتیجه بررسی ادمین در این
            بخش نمایش داده می‌شود.
          </p>
        </CardHeader>
        <CardContent>
          {ads.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              هنوز بنری نساخته‌اید.
            </p>
          ) : (
            <div className="space-y-3">
              {ads.map((ad) => (
                <article
                  key={ad.id}
                  className="rounded-xl border border-border p-4"
                >
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
                    {ad.html ? (
                      <BannerPreview html={ad.html} title={ad.title} />
                    ) : (
                      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 p-3 text-center text-xs text-muted-foreground">
                        <Megaphone className="size-6" strokeWidth={1.75} />
                        {ad.status === "PAID"
                          ? "پرداخت انجام شد؛ آماده ساخت با هوش مصنوعی"
                          : "پیش‌نمایش پس از ساخت نمایش داده می‌شود"}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{ad.title}</h3>
                        <Badge variant={statusVariants[ad.status]}>
                          {statusLabels[ad.status]}
                        </Badge>
                      </div>
                      {ad.topic ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          موضوع: {ad.topic}
                        </p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          هدف: {ad.city?.name ?? "—"} /{" "}
                          {ad.category?.name ?? "—"}
                        </span>
                        <span>
                          مبلغ:{" "}
                          {ad.price <= 0 ? "رایگان" : formatToman(ad.price)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" />
                          {ad.expiresAt
                            ? `تا ${formatDate(ad.expiresAt)}`
                            : `ایجاد ${formatDate(ad.createdAt)}`}
                        </span>
                      </div>
                      {ad.estimatedCostToman != null ? (
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span>
                            هزینه برآوردی توکن‌ها:{" "}
                            {formatToman(ad.estimatedCostToman)}
                          </span>
                          {ad.usdRateToman != null ? (
                            <span>
                              نرخ دلار: {formatToman(ad.usdRateToman)}
                            </span>
                          ) : null}
                          {ad.actualCostToman != null ? (
                            <span>
                              هزینه واقعی: {formatToman(ad.actualCostToman)}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="size-3.5 text-brand" />
                          نمایش: {fa(ad.impressionCount)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MousePointerClick className="size-3.5 text-brand" />
                          کلیک: {fa(ad.clickCount)}
                        </span>
                        <span>نرخ کلیک: {fa(ctrOf(ad))}٪</span>
                      </div>
                      {ad.status === "DRAFT" ? (
                        <div className="mt-3 space-y-2">
                          <p className="text-xs text-warning">
                            این سفارش در انتظار پرداخت است؛ ساخت بنر پس از
                            پرداخت آغاز می‌شود.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {ad.price <= 0 ? (
                              <Button
                                size="sm"
                                onClick={() =>
                                  void payExistingDraft(ad, "gateway")
                                }
                                loading={busy === `pay:${ad.id}:gateway`}
                              >
                                <Sparkles className="size-4" />
                                ساخت بنر (رایگان)
                              </Button>
                            ) : (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    void payExistingDraft(ad, "gateway")
                                  }
                                  loading={busy === `pay:${ad.id}:gateway`}
                                >
                                  <CreditCard className="size-4" />
                                  پرداخت آنلاین
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    void payExistingDraft(ad, "wallet")
                                  }
                                  loading={busy === `pay:${ad.id}:wallet`}
                                >
                                  <Wallet className="size-4" />
                                  پرداخت از کیف پول
                                </Button>
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() => void deleteDraft(ad)}
                              loading={busy === `delete:${ad.id}`}
                            >
                              <Trash2 className="size-4" />
                              حذف
                            </Button>
                          </div>
                        </div>
                      ) : null}
                      {ad.status === "PAID" ? (
                        <div className="mt-3 space-y-2">
                          <p className="text-xs text-brand">
                            پرداخت انجام شد. برای ساخت بنر با هوش مصنوعی
                            چابکان روی دکمه زیر بزنید.
                          </p>
                          {ad.generationError ? (
                            <p className="rounded-lg bg-destructive/10 px-2.5 py-2 text-xs leading-5 text-destructive">
                              آخرین تلاش ناموفق بود: {ad.generationError}
                            </p>
                          ) : null}
                          <Button
                            size="sm"
                            onClick={() => void generatePaidAd(ad)}
                            loading={busy === `generate:${ad.id}`}
                          >
                            <Sparkles className="size-4" />
                            ساخت بنر با هوش مصنوعی
                          </Button>
                        </div>
                      ) : null}
                      {ad.status === "PENDING_REVIEW" ? (
                        <p className="mt-2 text-xs text-warning">
                          بنر برای بررسی ادمین ارسال شده است.
                        </p>
                      ) : null}
                      {ad.status === "ACTIVE" ? (
                        <p className="mt-2 text-xs text-success">
                          بنر فعال است و در لیست‌های هدفمند نمایش داده می‌شود.
                        </p>
                      ) : null}
                      {ad.status === "REJECTED" ? (
                        <p className="mt-2 rounded-lg bg-destructive/10 px-2.5 py-2 text-xs leading-5 text-destructive">
                          دلیل رد: {ad.rejectionReason || "—"}
                          {ad.refundedAt
                            ? " · مبلغ به کیف پول شما بازگشت."
                            : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
