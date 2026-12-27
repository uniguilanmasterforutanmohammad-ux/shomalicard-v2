"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  apiRequest,
  type InquiryProviderData,
  type InquiryServiceData,
} from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

function AdminInquiries() {
  const [providers, setProviders] = useState<InquiryProviderData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeSlug, setActiveSlug] = useState("");
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<InquiryProviderData[]>(
        "/admin/inquiries",
      );
      setProviders(data);
      setActiveSlug((current) => {
        if (current && data.some((provider) => provider.slug === current)) {
          return current;
        }
        return data[0]?.slug ?? "";
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = useMemo(
    () => providers.find((provider) => provider.slug === activeSlug) ?? null,
    [providers, activeSlug],
  );

  const grouped = useMemo(() => {
    if (!active) {
      return [] as Array<{ category: string; services: InquiryServiceData[] }>;
    }
    const term = search.trim().toLowerCase();
    const matches = active.services.filter((service) => {
      if (!term) {
        return true;
      }
      return (
        service.name.toLowerCase().includes(term) ||
        service.slug.toLowerCase().includes(term) ||
        service.path.toLowerCase().includes(term) ||
        (service.category ?? "").toLowerCase().includes(term)
      );
    });
    const map = new Map<string, InquiryServiceData[]>();
    for (const service of matches) {
      const key = service.category ?? "سایر استعلام‌ها";
      const list = map.get(key) ?? [];
      list.push(service);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([category, services]) => ({
      category,
      services,
    }));
  }, [active, search]);

  function priceValue(service: InquiryServiceData): string {
    return drafts[service.id] ?? String(service.price);
  }

  async function savePrice(service: InquiryServiceData) {
    const raw = priceValue(service);
    const price = Number(raw.replace(/[^0-9]/g, ""));
    if (!Number.isFinite(price) || price < 0) {
      setError("قیمت نامعتبر است");
      return;
    }
    setBusyId(service.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/inquiries/services/${service.id}`, {
        method: "PATCH",
        body: JSON.stringify({ price }),
      });
      setDrafts((current) => {
        const next = { ...current };
        delete next[service.id];
        return next;
      });
      setNotice(`قیمت «${service.name}» ذخیره شد.`);
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function toggleService(service: InquiryServiceData) {
    setBusyId(service.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/inquiries/services/${service.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !service.isActive }),
      });
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function toggleProvider(provider: InquiryProviderData) {
    setBusyId(provider.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/inquiries/providers/${provider.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !provider.isActive }),
      });
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="سرویس‌های استعلام"
      subtitle="مدیریت سرویس‌دهنده‌ها و تعیین قیمت هر استعلام برای کاربران"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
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

      {loading && providers.length === 0 ? (
        <div className="flex justify-center py-16 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : providers.length === 0 ? (
        <Card className="px-6 py-12 text-center text-sm text-muted-foreground">
          هنوز سرویس استعلامی ثبت نشده است.
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-muted p-1">
            {providers.map((provider) => (
              <button
                key={provider.slug}
                type="button"
                onClick={() => {
                  setActiveSlug(provider.slug);
                  setSearch("");
                }}
                className={
                  active?.slug === provider.slug
                    ? "rounded-lg bg-card px-3 py-1.5 text-sm font-medium text-foreground shadow-sm"
                    : "rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
                }
              >
                {provider.name}
                <span className="ms-2 text-xs text-muted-foreground">
                  {fa(provider.serviceCount)}
                </span>
              </button>
            ))}
          </div>

          {active ? (
            <>
              <Card className="mb-5 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{active.name}</h3>
                      <Badge variant={active.isActive ? "success" : "default"}>
                        {active.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                      {active.tokenConfigured ? (
                        <Badge variant="success" className="gap-1">
                          <ShieldCheck className="size-3.5" />
                          کلید تنظیم شده
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="gap-1">
                          <ShieldAlert className="size-3.5" />
                          کلید تنظیم نشده
                        </Badge>
                      )}
                    </div>
                    {active.description ? (
                      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                        {active.description}
                      </p>
                    ) : null}
                    {active.baseUrl ? (
                      <p
                        dir="ltr"
                        className="mt-2 text-xs text-muted-foreground"
                      >
                        {active.baseUrl}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId === active.id}
                    onClick={() => void toggleProvider(active)}
                  >
                    {active.isActive ? "غیرفعال‌سازی سرویس‌دهنده" : "فعال‌سازی سرویس‌دهنده"}
                  </Button>
                </div>
              </Card>

              <div className="mb-4 flex items-center gap-2">
                <div className="relative w-full max-w-sm">
                  <Search className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="جستجوی استعلام (نام، نامک، مسیر)"
                    className="pe-9"
                  />
                </div>
                <span className="text-xs text-muted-foreground">
                  {fa(active.services.length)} استعلام
                </span>
              </div>

              <div className="space-y-6">
                {grouped.map((group) => (
                  <div key={group.category}>
                    <div className="mb-2 flex items-center gap-2">
                      <h4 className="text-sm font-semibold">{group.category}</h4>
                      <span className="text-xs text-muted-foreground">
                        {fa(group.services.length)} سرویس
                      </span>
                    </div>
                    <Card className="overflow-hidden">
                      <div className="responsive-table">
                        <table className="w-full text-sm">
                          <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                            <tr>
                              <th className="px-4 py-3 text-start font-medium">
                                استعلام
                              </th>
                              <th className="px-4 py-3 text-start font-medium">
                                پارامترها
                              </th>
                              <th className="px-4 py-3 text-start font-medium">
                                هزینه سرویس‌دهنده
                              </th>
                              <th className="px-4 py-3 text-start font-medium">
                                قیمت کاربر (تومان)
                              </th>
                              <th className="px-4 py-3 text-start font-medium">
                                وضعیت
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {group.services.map((service) => (
                              <tr
                                key={service.id}
                                className="border-b border-border last:border-0"
                              >
                                <td data-label="استعلام" className="px-4 py-3">
                                  <p className="font-medium">{service.name}</p>
                                  <p
                                    dir="ltr"
                                    className="mt-0.5 text-xs text-muted-foreground"
                                  >
                                    {service.method} {service.path}
                                  </p>
                                </td>
                                <td data-label="پارامترها" className="px-4 py-3">
                                  {service.fields.length === 0 ? (
                                    <span className="text-xs text-muted-foreground">
                                      —
                                    </span>
                                  ) : (
                                    <div className="flex flex-wrap gap-1">
                                      {service.fields.map((field) => (
                                        <span
                                          key={field.name}
                                          dir="ltr"
                                          className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                                        >
                                          {field.name}
                                          {field.required ? "*" : ""}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td
                                  data-label="هزینه سرویس‌دهنده"
                                  className="px-4 py-3 text-xs text-muted-foreground"
                                >
                                  {service.providerCost > 0
                                    ? formatToman(
                                        Math.round(service.providerCost / 10),
                                      )
                                    : "—"}
                                </td>
                                <td
                                  data-label="قیمت کاربر (تومان)"
                                  className="px-4 py-3"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <Input
                                      dir="ltr"
                                      inputMode="numeric"
                                      value={priceValue(service)}
                                      onChange={(event) =>
                                        setDrafts((current) => ({
                                          ...current,
                                          [service.id]: event.target.value,
                                        }))
                                      }
                                      className="h-9 w-28"
                                    />
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="size-9 px-0"
                                      disabled={
                                        busyId === service.id ||
                                        drafts[service.id] === undefined
                                      }
                                      onClick={() => void savePrice(service)}
                                      aria-label="ذخیره قیمت"
                                    >
                                      {busyId === service.id ? (
                                        <Loader2 className="size-4 animate-spin" />
                                      ) : (
                                        <Save className="size-4" />
                                      )}
                                    </Button>
                                  </div>
                                </td>
                                <td data-label="وضعیت" className="px-4 py-3">
                                  <button
                                    type="button"
                                    disabled={busyId === service.id}
                                    onClick={() => void toggleService(service)}
                                    className="inline-flex items-center gap-1 text-xs"
                                  >
                                    <Badge
                                      variant={
                                        service.isActive ? "success" : "default"
                                      }
                                    >
                                      {service.isActive ? (
                                        <>
                                          <CheckCircle2 className="size-3.5" />
                                          فعال
                                        </>
                                      ) : (
                                        "غیرفعال"
                                      )}
                                    </Badge>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  </div>
                ))}
                {grouped.length === 0 ? (
                  <Card className="px-6 py-10 text-center text-sm text-muted-foreground">
                    استعلامی با این جستجو یافت نشد.
                  </Card>
                ) : null}
              </div>
            </>
          ) : null}
        </>
      )}
    </PanelLayout>
  );
}

export default function AdminInquiriesPage() {
  return (
    <AdminGate>
      <AdminInquiries />
    </AdminGate>
  );
}
