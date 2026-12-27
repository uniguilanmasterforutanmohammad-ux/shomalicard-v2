"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { BoostIcon } from "@/components/business/boost-icon";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  apiRequest,
  type AdminBoostHistoryItem,
  type AdminBoostPackageData,
} from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

interface PackageForm {
  name: string;
  description: string;
  price: string;
  durationDays: string;
  isOneTime: boolean;
  maxSlots: string;
  insertEvery: string;
  features: string;
  rules: string;
  isActive: boolean;
  sortOrder: string;
}

const statusLabels: Record<string, string> = {
  ACTIVE: "فعال",
  SCHEDULED: "زمان‌بندی‌شده",
  EXPIRED: "منقضی‌شده",
  CANCELED: "لغوشده",
};

const methodLabels: Record<string, string> = {
  GATEWAY: "پرداخت آنلاین",
  WALLET: "کیف پول",
  FREE: "رایگان",
};

function toForm(pack: AdminBoostPackageData): PackageForm {
  return {
    name: pack.name,
    description: pack.description ?? "",
    price: String(pack.price),
    durationDays: String(pack.durationDays),
    isOneTime: Boolean(pack.isOneTime),
    maxSlots: String(pack.maxSlots ?? 2),
    insertEvery: String(pack.insertEvery ?? 5),
    features: (pack.features ?? []).join("\n"),
    rules: (pack.rules ?? []).join("\n"),
    isActive: pack.isActive,
    sortOrder: String(pack.sortOrder),
  };
}

function isLadderPackage(slug: string): boolean {
  return slug === "ladder" || slug === "targeted-ladder";
}

function isFeaturedPackage(slug: string): boolean {
  return slug === "featured";
}

function AdminBoosts() {
  const [tab, setTab] = useState<"packages" | "history">("packages");
  const [packages, setPackages] = useState<AdminBoostPackageData[]>([]);
  const [history, setHistory] = useState<AdminBoostHistoryItem[]>([]);
  const [forms, setForms] = useState<Record<string, PackageForm>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPackages = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AdminBoostPackageData[]>(
        "/admin/boosts/packages",
      );
      setPackages(data);
      setForms(
        Object.fromEntries(data.map((pack) => [pack.id, toForm(pack)])),
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AdminBoostHistoryItem[]>(
        "/admin/boosts/history",
      );
      setHistory(data);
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
    if (tab === "history") {
      void loadHistory();
    }
  }, [tab, loadHistory]);

  function updateForm(id: string, patch: Partial<PackageForm>) {
    setForms((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  }

  async function savePackage(pack: AdminBoostPackageData) {
    const form = forms[pack.id];
    if (!form) {
      return;
    }
    setBusy(pack.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/boosts/packages/${pack.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim(),
          price: Number(form.price) || 0,
          durationDays: Number(form.durationDays) || 1,
          isOneTime: isLadderPackage(pack.slug)
            ? true
            : isFeaturedPackage(pack.slug)
              ? false
              : form.isOneTime,
          maxSlots: Number(form.maxSlots) || 1,
          insertEvery: Number(form.insertEvery) || 1,
          features: form.features
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
          rules: form.rules
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
          isActive: form.isActive,
          sortOrder: Number(form.sortOrder) || 0,
        }),
      });
      setNotice(`بسته «${form.name}» ذخیره شد.`);
      await loadPackages();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleActive(pack: AdminBoostPackageData) {
    setBusy(pack.id);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/admin/boosts/packages/${pack.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !pack.isActive }),
      });
      await loadPackages();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="افزایش بازدید"
      subtitle="مدیریت نردبان، ویژه‌ها، تبلیغات، تبلیغات در لیست و مشاهده تاریخچه فعال‌سازی"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { value: "packages", label: "قیمت‌گذاری بسته‌ها" },
            { value: "history", label: "تاریخچه فعال‌سازی" },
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
        loading ? (
          <div className="flex justify-center py-12 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {packages.map((pack) => {
              const form = forms[pack.id];
              if (!form) {
                return null;
              }
              const ladder = isLadderPackage(pack.slug);
              const featured = isFeaturedPackage(pack.slug);
              return (
                <Card key={pack.id} className="p-5">
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-xl bg-accent p-2 text-accent-foreground">
                        <BoostIcon slug={pack.slug} className="size-5" />
                      </span>
                      <div>
                        <h3 className="font-semibold">{pack.name}</h3>
                        <p dir="ltr" className="text-xs text-muted-foreground">
                          {pack.slug}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={pack.isActive ? "success" : "default"}>
                        {pack.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                      <Badge variant="outline">
                        {fa(pack.boostCount)} فعال‌سازی
                      </Badge>
                      {pack.isOneTime || ladder ? (
                        <Badge variant="warning">یک‌بار</Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <Label htmlFor={`boost-name-${pack.id}`}>نام</Label>
                      <Input
                        id={`boost-name-${pack.id}`}
                        value={form.name}
                        onChange={(event) =>
                          updateForm(pack.id, { name: event.target.value })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor={`boost-price-${pack.id}`}>
                          قیمت (تومان)
                        </Label>
                        <Input
                          id={`boost-price-${pack.id}`}
                          dir="ltr"
                          inputMode="numeric"
                          value={form.price}
                          onChange={(event) =>
                            updateForm(pack.id, { price: event.target.value })
                          }
                        />
                      </div>
                      {!ladder ? (
                        <div>
                          <Label htmlFor={`boost-duration-${pack.id}`}>
                            مدت اعتبار (روز)
                          </Label>
                          <Input
                            id={`boost-duration-${pack.id}`}
                            dir="ltr"
                            inputMode="numeric"
                            disabled={form.isOneTime}
                            value={form.durationDays}
                            onChange={(event) =>
                              updateForm(pack.id, {
                                durationDays: event.target.value,
                              })
                            }
                          />
                        </div>
                      ) : null}
                    </div>
                    {ladder ? (
                      <div className="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
                        این بسته فقط به‌صورت «یک‌بار» ارائه می‌شود و مدت اعتبار
                        روزانه ندارد.
                      </div>
                    ) : featured ? (
                      <div className="rounded-xl border border-brand/30 bg-accent/50 px-3 py-2 text-sm text-accent-foreground">
                        این بسته همیشه مدت‌دار است؛ تعداد جایگاه‌های هم‌زمان و
                        مدت نمایش از تنظیمات همین صفحه تعیین می‌شود.
                      </div>
                    ) : (
                      <label className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                        <input
                          type="checkbox"
                          checked={form.isOneTime}
                          onChange={(event) =>
                            updateForm(pack.id, {
                              isOneTime: event.target.checked,
                            })
                          }
                        />
                        مدل یک‌بار (بدون انقضای روزانه — هر پرداخت یک ارتقا)
                      </label>
                    )}
                    {pack.slug === "top-ad" || featured ? (
                      <div>
                        <Label htmlFor={`boost-slots-${pack.id}`}>
                          {featured
                            ? "حداکثر تعداد نمایش هم‌زمان در کادر ویژه‌ها"
                            : "حداکثر کارت تبلیغاتی هم‌زمان در صدر لیست"}
                        </Label>
                        <Input
                          id={`boost-slots-${pack.id}`}
                          dir="ltr"
                          inputMode="numeric"
                          value={form.maxSlots}
                          onChange={(event) =>
                            updateForm(pack.id, {
                              maxSlots: event.target.value,
                            })
                          }
                        />
                      </div>
                    ) : null}
                    {pack.slug === "in-list-ad" ? (
                      <div>
                        <Label htmlFor={`boost-interval-${pack.id}`}>
                          نمایش یک تبلیغ بعد از هر چند کارت عادی
                        </Label>
                        <Input
                          id={`boost-interval-${pack.id}`}
                          dir="ltr"
                          inputMode="numeric"
                          value={form.insertEvery}
                          onChange={(event) =>
                            updateForm(pack.id, {
                              insertEvery: event.target.value,
                            })
                          }
                        />
                      </div>
                    ) : null}
                    <div>
                      <Label htmlFor={`boost-desc-${pack.id}`}>توضیحات</Label>
                      <Textarea
                        id={`boost-desc-${pack.id}`}
                        className="min-h-20"
                        value={form.description}
                        onChange={(event) =>
                          updateForm(pack.id, {
                            description: event.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor={`boost-features-${pack.id}`}>
                        ویژگی‌ها (هر خط یک مورد)
                      </Label>
                      <Textarea
                        id={`boost-features-${pack.id}`}
                        value={form.features}
                        onChange={(event) =>
                          updateForm(pack.id, {
                            features: event.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor={`boost-rules-${pack.id}`}>
                        قوانین نمایش به کاربر (هر خط یک مورد)
                      </Label>
                      <Textarea
                        id={`boost-rules-${pack.id}`}
                        value={form.rules}
                        onChange={(event) =>
                          updateForm(pack.id, {
                            rules: event.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor={`boost-status-${pack.id}`}>
                          وضعیت
                        </Label>
                        <Select
                          id={`boost-status-${pack.id}`}
                          value={form.isActive ? "1" : "0"}
                          onChange={(event) =>
                            updateForm(pack.id, {
                              isActive: event.target.value === "1",
                            })
                          }
                        >
                          <option value="1">فعال</option>
                          <option value="0">غیرفعال</option>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor={`boost-order-${pack.id}`}>ترتیب</Label>
                        <Input
                          id={`boost-order-${pack.id}`}
                          dir="ltr"
                          inputMode="numeric"
                          value={form.sortOrder}
                          onChange={(event) =>
                            updateForm(pack.id, {
                              sortOrder: event.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        loading={busy === pack.id}
                        onClick={() => void savePackage(pack)}
                      >
                        <Save className="size-4" />
                        ذخیره
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busy === pack.id}
                        onClick={() => void toggleActive(pack)}
                      >
                        {pack.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : loading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : history.length === 0 ? (
        <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
          هنوز درخواستی برای افزایش بازدید ثبت نشده است.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">کسب‌وکار</th>
                  <th className="px-4 py-3 text-start font-medium">بسته</th>
                  <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                  <th className="px-4 py-3 text-start font-medium">روش پرداخت</th>
                  <th className="px-4 py-3 text-start font-medium">مبلغ</th>
                  <th className="px-4 py-3 text-start font-medium">شروع</th>
                  <th className="px-4 py-3 text-start font-medium">انقضا</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-border last:border-0"
                  >
                    <td data-label="کسب‌وکار" className="px-4 py-3">
                      <p className="font-medium">{item.business.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.business.owner?.fullName ?? "—"}
                        {item.business.city?.name
                          ? ` · ${item.business.city.name}`
                          : ""}
                        {item.business.category?.name
                          ? ` · ${item.business.category.name}`
                          : ""}
                      </p>
                    </td>
                    <td data-label="بسته" className="px-4 py-3">
                      {item.package.name}
                    </td>
                    <td data-label="وضعیت" className="px-4 py-3">
                      <Badge
                        variant={
                          item.status === "ACTIVE"
                            ? "success"
                            : item.status === "SCHEDULED"
                              ? "warning"
                            : item.status === "EXPIRED"
                              ? "warning"
                              : "default"
                        }
                      >
                        {statusLabels[item.status] ?? item.status}
                      </Badge>
                    </td>
                    <td data-label="روش پرداخت" className="px-4 py-3">
                      {methodLabels[item.paymentMethod] ?? item.paymentMethod}
                    </td>
                    <td data-label="مبلغ" className="px-4 py-3">
                      {formatToman(item.amount)}
                    </td>
                    <td
                      data-label="شروع"
                      className="px-4 py-3 text-xs text-muted-foreground"
                    >
                      {new Date(item.startedAt).toLocaleDateString("fa-IR")}
                    </td>
                    <td
                      data-label="انقضا"
                      className="px-4 py-3 text-xs text-muted-foreground"
                    >
                      {item.expiresAt ? (
                        new Date(item.expiresAt).toLocaleDateString("fa-IR")
                      ) : item.package.isOneTime ? (
                        "بدون انقضا (یک‌بار)"
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </PanelLayout>
  );
}

export default function AdminBoostsPage() {
  return (
    <AdminGate>
      <AdminBoosts />
    </AdminGate>
  );
}
