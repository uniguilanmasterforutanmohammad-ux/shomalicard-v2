"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { NotificationPricingCard } from "@/components/admin/notification-pricing-card";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  apiRequest,
  type AdminStoreDeliveryData,
  type AdminStorePackageData,
  type AdminStoreSubscriptionData,
} from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

interface Restrictions {
  business: string[];
  card: string[];
  biolink: string[];
}

interface FormState {
  name: string;
  slug: string;
  description: string;
  price: string;
  discount3Months: string;
  discount6Months: string;
  discount12Months: string;
  payPerUseEnabled: boolean;
  payPerUseMarkupPercent: string;
  features: string;
  postingEnabled: boolean;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: string;
  restrictions: Restrictions;
}

const EMPTY: FormState = {
  name: "",
  slug: "",
  description: "",
  price: "0",
  discount3Months: "0",
  discount6Months: "0",
  discount12Months: "0",
  payPerUseEnabled: false,
  payPerUseMarkupPercent: "20",
  features: "",
  postingEnabled: false,
  isActive: true,
  isDefault: false,
  sortOrder: "0",
  restrictions: { business: [], card: [], biolink: [] },
};

const BUSINESS_FIELDS = [
  { key: "phone", label: "تلفن" },
  { key: "phones", label: "شماره‌های تماس" },
  { key: "address", label: "آدرس" },
  { key: "description", label: "توضیحات" },
  { key: "managerName", label: "نام مدیر" },
  { key: "logoUrl", label: "لوگو" },
  { key: "coverUrl", label: "تصویر کاور" },
  { key: "socialLinks", label: "شبکه‌های اجتماعی" },
];

const CARD_FIELDS = [
  { key: "phone", label: "تلفن" },
  { key: "address", label: "آدرس" },
  { key: "socialLinks", label: "شبکه‌های اجتماعی" },
];

const SOCIAL_KEYS = [
  { key: "instagram", label: "اینستاگرام" },
  { key: "telegram", label: "تلگرام" },
  { key: "whatsapp", label: "واتس‌اپ" },
  { key: "linkedin", label: "لینکدین" },
  { key: "youtube", label: "یوتیوب" },
  { key: "aparat", label: "آپارات" },
  { key: "eitaa", label: "ایتا" },
  { key: "bale", label: "بله" },
  { key: "website", label: "وب‌سایت" },
];

function toggle(list: string[], key: string): string[] {
  return list.includes(key) ? list.filter((item) => item !== key) : [...list, key];
}

function RestrictionGroup({
  title,
  hint,
  options,
  selected,
  onToggle,
}: {
  title: string;
  hint: string;
  options: Array<{ key: string; label: string }>;
  selected: string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="rounded-xl border border-border p-3">
      <p className="text-sm font-medium">{title}</p>
      <p className="mb-2 text-xs text-muted-foreground">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option.key);
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => onToggle(option.key)}
              className={
                active
                  ? "rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1 text-xs text-destructive"
                  : "rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
              }
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function planPreviewFor(pack: AdminStorePackageData) {
  const defs = [
    { label: "سه ماهه", months: 3, discount: pack.discount3Months ?? 0 },
    { label: "شش ماهه", months: 6, discount: pack.discount6Months ?? 0 },
    { label: "یک ساله", months: 12, discount: pack.discount12Months ?? 0 },
  ];
  return defs.map((def) => ({
    ...def,
    amount: Math.round(pack.price * def.months * (1 - def.discount / 100)),
  }));
}

function AdminPackages() {
  const [tab, setTab] = useState<
    "packages" | "subscriptions" | "deliveries"
  >("packages");
  const [packages, setPackages] = useState<AdminStorePackageData[]>([]);
  const [subscriptions, setSubscriptions] = useState<
    AdminStoreSubscriptionData[]
  >([]);
  const [deliveries, setDeliveries] = useState<AdminStoreDeliveryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminStorePackageData | null>(null);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AdminStorePackageData[]>(
        "/admin/store/packages",
      );
      setPackages(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AdminStoreSubscriptionData[]>(
        "/admin/store/subscriptions",
      );
      setSubscriptions(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDeliveries = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AdminStoreDeliveryData[]>(
        "/admin/store/deliveries",
      );
      setDeliveries(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  useEffect(() => {
    if (tab === "subscriptions") {
      void loadSubscriptions();
    }
  }, [tab, loadSubscriptions]);

  useEffect(() => {
    if (tab === "deliveries") {
      void loadDeliveries();
    }
  }, [tab, loadDeliveries]);

  const planPreview = useMemo(() => {
    const monthly = Number(form.price) || 0;
    const defs = [
      { label: "یک ماهه", months: 1, discount: 0 },
      { label: "سه ماهه", months: 3, discount: Number(form.discount3Months) || 0 },
      { label: "شش ماهه", months: 6, discount: Number(form.discount6Months) || 0 },
      { label: "یک ساله", months: 12, discount: Number(form.discount12Months) || 0 },
    ];
    return defs.map((def) => ({
      ...def,
      amount: Math.round(monthly * def.months * (1 - def.discount / 100)),
    }));
  }, [form.price, form.discount3Months, form.discount6Months, form.discount12Months]);

  const hourlyPreview = useMemo(() => {
    const monthly = Number(form.price) || 0;
    const markup = Number(form.payPerUseMarkupPercent) || 0;
    return Math.round((monthly / (30 * 24)) * (1 + markup / 100));
  }, [form.price, form.payPerUseMarkupPercent]);

  async function toggleDelivery(storeId: string, isEnabled: boolean) {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/store/deliveries/${storeId}`, {
        method: "PATCH",
        body: JSON.stringify({ isEnabled }),
      });
      setDeliveries((current) =>
        current.map((item) =>
          item.storeId === storeId ? { ...item, isEnabled } : item,
        ),
      );
      setNotice("وضعیت اتصال رهیاب به‌روزرسانی شد.");
    } catch (caught) {
      setError((caught as Error).message);
    }
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function startEdit(pack: AdminStorePackageData) {
    setEditingId(pack.id);
    setForm({
      name: pack.name,
      slug: pack.slug,
      description: pack.description ?? "",
      price: String(pack.price),
      discount3Months: String(pack.discount3Months ?? 0),
      discount6Months: String(pack.discount6Months ?? 0),
      discount12Months: String(pack.discount12Months ?? 0),
      payPerUseEnabled: pack.payPerUseEnabled ?? false,
      payPerUseMarkupPercent: String(pack.payPerUseMarkupPercent ?? 0),
      features: ((pack.features ?? []) as string[]).join("\n"),
      postingEnabled: pack.postingEnabled ?? false,
      isActive: pack.isActive,
      isDefault: pack.isDefault ?? false,
      sortOrder: String(pack.sortOrder),
      restrictions: {
        business: pack.displayRestrictions?.business ?? [],
        card: pack.displayRestrictions?.card ?? [],
        biolink: pack.displayRestrictions?.biolink ?? [],
      },
    });
    setTab("packages");
  }

  async function submit() {
    if (form.name.trim().length < 2) {
      setError("نام اشتراک الزامی است");
      return;
    }
    const monthly = Number(form.price) || 0;
    const discounts = [
      Number(form.discount3Months) || 0,
      Number(form.discount6Months) || 0,
      Number(form.discount12Months) || 0,
    ];
    if (discounts.some((value) => value < 0 || value > 100)) {
      setError("درصد تخفیف باید بین ۰ تا ۱۰۰ باشد");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const features = form.features
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const payload = {
      name: form.name.trim(),
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      ...(form.description.trim()
        ? { description: form.description.trim() }
        : {}),
      price: monthly,
      durationDays: 30,
      discount3Months: discounts[0],
      discount6Months: discounts[1],
      discount12Months: discounts[2],
      payPerUseEnabled: form.payPerUseEnabled,
      payPerUseMarkupPercent: Number(form.payPerUseMarkupPercent) || 0,
      displayRestrictions: form.restrictions,
      features,
      postingEnabled: form.postingEnabled,
      isActive: form.isActive,
      isDefault: form.isDefault,
      sortOrder: Number(form.sortOrder) || 0,
    };
    try {
      if (editingId) {
        await apiRequest(`/admin/store/packages/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice("اشتراک ذخیره شد.");
      } else {
        await apiRequest("/admin/store/packages", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice("اشتراک ایجاد شد.");
      }
      reset();
      await loadPackages();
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
      await apiRequest(`/admin/store/packages/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      await loadPackages();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(pack: AdminStorePackageData) {
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/admin/store/packages/${pack.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !pack.isActive }),
      });
      await loadPackages();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="اشتراک‌های فروشگاه"
      subtitle="مدیریت اشتراک‌ها، قیمت‌گذاری ماهانه/فصلی/ساعتی و محدودیت نمایش"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { value: "packages", label: "اشتراک‌ها" },
            { value: "subscriptions", label: "خریدها" },
            { value: "deliveries", label: "اتصال رهیاب" },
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

      {tab === "packages" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-1">
            <h3 className="mb-4 text-sm font-semibold">
              {editingId ? "ویرایش اشتراک" : "اشتراک جدید"}
            </h3>
            <div className="space-y-3">
              <div>
                <Label htmlFor="pk-name">نام *</Label>
                <Input
                  id="pk-name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                  placeholder="مثال: اشتراک حرفه‌ای"
                />
              </div>
              <div>
                <Label htmlFor="pk-slug">نامک (انگلیسی)</Label>
                <Input
                  id="pk-slug"
                  dir="ltr"
                  value={form.slug}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, slug: event.target.value }))
                  }
                  placeholder="pro"
                />
              </div>
              <div>
                <Label htmlFor="pk-price">قیمت ماهانه (تومان)</Label>
                <Input
                  id="pk-price"
                  dir="ltr"
                  inputMode="numeric"
                  value={form.price}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, price: event.target.value }))
                  }
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label htmlFor="pk-d3">تخفیف ۳ ماهه٪</Label>
                  <Input
                    id="pk-d3"
                    dir="ltr"
                    inputMode="numeric"
                    value={form.discount3Months}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        discount3Months: event.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="pk-d6">تخفیف ۶ ماهه٪</Label>
                  <Input
                    id="pk-d6"
                    dir="ltr"
                    inputMode="numeric"
                    value={form.discount6Months}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        discount6Months: event.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="pk-d12">تخفیف ۱۲ ماهه٪</Label>
                  <Input
                    id="pk-d12"
                    dir="ltr"
                    inputMode="numeric"
                    value={form.discount12Months}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        discount12Months: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="rounded-xl bg-muted/50 p-2 text-xs text-muted-foreground">
                {planPreview.map((plan) => (
                  <p key={plan.label} className="flex justify-between">
                    <span>{plan.label}</span>
                    <span>{formatToman(plan.amount)}</span>
                  </p>
                ))}
              </div>

              <div className="rounded-xl border border-border p-3">
                <p className="mb-1 text-sm font-medium">پرداخت به ازای مصرف</p>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={form.payPerUseEnabled}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        payPerUseEnabled: event.target.checked,
                      }))
                    }
                  />
                  فعال‌سازی اشتراک ساعتی (کسر از کیف پول)
                </label>
                <div className="mt-2 grid grid-cols-2 items-end gap-2">
                  <div>
                    <Label htmlFor="pk-markup">درصد گران‌تر از ماهانه</Label>
                    <Input
                      id="pk-markup"
                      dir="ltr"
                      inputMode="numeric"
                      value={form.payPerUseMarkupPercent}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          payPerUseMarkupPercent: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <p className="pb-2 text-xs text-muted-foreground">
                    نرخ ساعتی: {formatToman(hourlyPreview)}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border p-3">
                <p className="mb-1 text-sm font-medium">پست کسب‌وکار</p>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={form.postingEnabled}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        postingEnabled: event.target.checked,
                      }))
                    }
                  />
                  فعال‌سازی انتشار پست در فید برای این اشتراک
                </label>
              </div>

              <div>
                <Label htmlFor="pk-desc">توضیحات</Label>
                <Textarea
                  id="pk-desc"
                  className="min-h-20"
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="pk-features">ویژگی‌ها (هر خط یک مورد)</Label>
                <Textarea
                  id="pk-features"
                  value={form.features}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      features: event.target.value,
                    }))
                  }
                  placeholder={"نمایش کامل شبکه‌های اجتماعی\nنمایش آدرس و تلفن"}
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold">محدودیت نمایش</p>
                <p className="text-xs text-muted-foreground">
                  موارد انتخاب‌شده فقط در نمایش عمومی مخفی می‌شوند و ساخت کسب‌وکار
                  را محدود نمی‌کنند.
                </p>
                <RestrictionGroup
                  title="صفحه کسب‌وکار"
                  hint="فیلدهای مخفی در صفحه عمومی کسب‌وکار"
                  options={BUSINESS_FIELDS}
                  selected={form.restrictions.business}
                  onToggle={(key) =>
                    setForm((current) => ({
                      ...current,
                      restrictions: {
                        ...current.restrictions,
                        business: toggle(current.restrictions.business, key),
                      },
                    }))
                  }
                />
                <RestrictionGroup
                  title="کارت ویزیت"
                  hint="فیلدهای مخفی در کارت ویزیت"
                  options={CARD_FIELDS}
                  selected={form.restrictions.card}
                  onToggle={(key) =>
                    setForm((current) => ({
                      ...current,
                      restrictions: {
                        ...current.restrictions,
                        card: toggle(current.restrictions.card, key),
                      },
                    }))
                  }
                />
                <RestrictionGroup
                  title="بیولینک"
                  hint="شبکه‌های اجتماعی مخفی در بیولینک"
                  options={SOCIAL_KEYS}
                  selected={form.restrictions.biolink}
                  onToggle={(key) =>
                    setForm((current) => ({
                      ...current,
                      restrictions: {
                        ...current.restrictions,
                        biolink: toggle(current.restrictions.biolink, key),
                      },
                    }))
                  }
                />
              </div>

              <div className="rounded-xl border border-border p-3">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={form.isDefault}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        isDefault: event.target.checked,
                      }))
                    }
                  />
                  <span>
                    <span className="font-medium">اشتراک پیش‌فرض</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      با فعال‌سازی، این اشتراک برای همه کسب‌وکارهای بدون اشتراک
                      فعال می‌شود و قوانین آن اعمال می‌گردد.
                    </span>
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="pk-status">وضعیت</Label>
                  <Select
                    id="pk-status"
                    value={form.isActive ? "1" : "0"}
                    disabled={form.isDefault}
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
                <div>
                  <Label htmlFor="pk-order">ترتیب</Label>
                  <Input
                    id="pk-order"
                    dir="ltr"
                    inputMode="numeric"
                    value={form.sortOrder}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        sortOrder: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  onClick={() => void submit()}
                  loading={busy}
                  className="flex-1"
                >
                  <Plus className="size-4" />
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
            {loading ? (
              <div className="flex justify-center py-10 text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
              </div>
            ) : packages.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                هنوز اشتراکی ثبت نشده است.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {packages.map((pack) => (
                  <li key={pack.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {pack.name}
                          </span>
                          <Badge variant={pack.isActive ? "success" : "default"}>
                            {pack.isActive ? "فعال" : "غیرفعال"}
                          </Badge>
                          {pack.isDefault ? (
                            <Badge variant="brand">پیش‌فرض</Badge>
                          ) : null}
                          <Badge variant="outline">
                            {fa(pack.subscriptionCount)} اشتراک
                          </Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                          <span dir="ltr">{pack.slug}</span>
                          <span>ماهانه: {formatToman(pack.price)}</span>
                          {planPreviewFor(pack).map((plan) => (
                            <span key={plan.label}>
                              {plan.label}: {formatToman(plan.amount)}
                              {plan.discount ? ` (${fa(plan.discount)}٪ تخفیف)` : ""}
                            </span>
                          ))}
                          {pack.payPerUseEnabled ? (
                            <span>
                              ساعتی:{" "}
                              {formatToman(
                                Math.round(
                                  (pack.price / (30 * 24)) *
                                    (1 + pack.payPerUseMarkupPercent / 100),
                                ),
                              )}
                            </span>
                          ) : null}
                          {pack.postingEnabled ? (
                            <span className="text-brand">پست فعال</span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy || (pack.isDefault && pack.isActive)}
                          onClick={() => void toggleActive(pack)}
                        >
                          {pack.isActive ? "غیرفعال" : "فعال"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => startEdit(pack)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy || pack.isDefault}
                          onClick={() => setDeleteTarget(pack)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <NotificationPricingCard />
        </div>
      ) : tab === "subscriptions" ? (
        loading ? (
          <div className="flex justify-center py-12 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : subscriptions.length === 0 ? (
          <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
            هنوز اشتراکی خریداری نشده است.
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="responsive-table">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">کسب‌وکار</th>
                    <th className="px-4 py-3 text-start font-medium">کاربر</th>
                    <th className="px-4 py-3 text-start font-medium">اشتراک</th>
                    <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                    <th className="px-4 py-3 text-start font-medium">انقضا</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((sub) => (
                    <tr key={sub.id} className="border-b border-border last:border-0">
                      <td data-label="کسب‌وکار" className="px-4 py-3">
                        <p className="font-medium">{sub.business.name}</p>
                        <p dir="ltr" className="text-xs text-muted-foreground">
                          {sub.business.slug}
                        </p>
                      </td>
                      <td data-label="کاربر" className="px-4 py-3">
                        <p className="font-medium">{sub.user.fullName}</p>
                        <p dir="ltr" className="text-xs text-muted-foreground">
                          {sub.user.phone ?? "—"}
                        </p>
                      </td>
                      <td data-label="اشتراک" className="px-4 py-3">
                        {sub.package.name}
                      </td>
                      <td data-label="وضعیت" className="px-4 py-3">
                        <Badge
                          variant={
                            sub.status === "ACTIVE"
                              ? "success"
                              : sub.status === "EXPIRED"
                                ? "warning"
                                : "default"
                          }
                        >
                          {sub.status === "ACTIVE"
                            ? "فعال"
                            : sub.status === "EXPIRED"
                              ? "منقضی"
                              : "لغوشده"}
                        </Badge>
                      </td>
                      <td
                        data-label="انقضا"
                        className="px-4 py-3 text-xs text-muted-foreground"
                      >
                        {sub.expiresAt
                          ? new Date(sub.expiresAt).toLocaleDateString("fa-IR")
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : (
        <Card className="p-5">
          <h3 className="mb-1 text-sm font-semibold">اتصال فروشگاه‌ها به رهیاب</h3>
          <p className="mb-4 text-xs text-muted-foreground">
            هر کسب‌وکار با کلید API اختصاصی خود به رهیاب وصل می‌شود. ادمین می‌تواند
            دسترسی هر فروشگاه را فعال یا غیرفعال کند.
          </p>
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="p-2 text-start">فروشگاه</th>
                  <th className="p-2 text-start">مالک</th>
                  <th className="p-2 text-start">کلیدها</th>
                  <th className="p-2 text-start">وبهوک</th>
                  <th className="p-2 text-start">ارسال رهیاب</th>
                  <th className="p-2 text-start">آخرین بررسی</th>
                  <th className="p-2 text-start">وضعیت</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((item) => (
                  <tr key={item.storeId} className="border-b border-border/60">
                    <td data-label="فروشگاه" className="p-2">
                      <div className="font-medium">{item.storeName}</div>
                      <div dir="ltr" className="text-xs text-muted-foreground">
                        {item.storeSlug}
                      </div>
                    </td>
                    <td data-label="مالک" className="p-2">
                      <div>{item.owner?.fullName}</div>
                      <div dir="ltr" className="text-xs text-muted-foreground">
                        {item.owner?.phone ?? "—"}
                      </div>
                    </td>
                    <td data-label="کلیدها" className="p-2">
                      <Badge variant={item.hasCredentials ? "success" : "outline"}>
                        {item.hasCredentials ? "تنظیم‌شده" : "ناقص"}
                      </Badge>
                    </td>
                    <td data-label="وبهوک" className="p-2">
                      <Badge variant={item.hasWebhookSecret ? "success" : "outline"}>
                        {item.hasWebhookSecret ? "تنظیم‌شده" : "ناقص"}
                      </Badge>
                    </td>
                    <td data-label="ارسال رهیاب" className="p-2">
                      {fa(item.rahyabOrders)}
                    </td>
                    <td data-label="آخرین بررسی" className="p-2 text-xs">
                      {item.lastVerifiedAt
                        ? new Date(item.lastVerifiedAt).toLocaleString("fa-IR")
                        : "—"}
                    </td>
                    <td data-label="وضعیت" className="p-2">
                      <Button
                        size="sm"
                        variant={item.isEnabled ? "outline" : "primary"}
                        onClick={() =>
                          void toggleDelivery(item.storeId, !item.isEnabled)
                        }
                      >
                        {item.isEnabled ? "غیرفعال‌سازی" : "فعال‌سازی"}
                      </Button>
                    </td>
                  </tr>
                ))}
                {deliveries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-4 text-center text-muted-foreground">
                      فروشگاهی یافت نشد.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={busy}
        title="تایید حذف اشتراک"
        description={
          deleteTarget
            ? `اشتراک «${deleteTarget.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </PanelLayout>
  );
}

export default function AdminPackagesPage() {
  return (
    <AdminGate>
      <AdminPackages />
    </AdminGate>
  );
}
