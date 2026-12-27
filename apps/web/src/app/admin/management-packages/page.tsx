"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  apiRequest,
  type AdminManagementPackageData,
  type AdminManagementSubscriptionData,
} from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

interface FormState {
  name: string;
  slug: string;
  description: string;
  price: string;
  durationDays: string;
  features: string;
  isActive: boolean;
  sortOrder: string;
}

const EMPTY: FormState = {
  name: "",
  slug: "",
  description: "",
  price: "0",
  durationDays: "30",
  features: "",
  isActive: true,
  sortOrder: "0",
};

function AdminManagementPackages() {
  const [tab, setTab] = useState<"packages" | "subscriptions">("packages");
  const [packages, setPackages] = useState<AdminManagementPackageData[]>([]);
  const [subscriptions, setSubscriptions] = useState<
    AdminManagementSubscriptionData[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminManagementPackageData | null>(null);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AdminManagementPackageData[]>(
        "/admin/management-packages",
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
      const data = await apiRequest<AdminManagementSubscriptionData[]>(
        "/admin/management-packages/subscriptions",
      );
      setSubscriptions(data);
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

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function startEdit(pkg: AdminManagementPackageData) {
    setEditingId(pkg.id);
    setForm({
      name: pkg.name,
      slug: pkg.slug,
      description: pkg.description ?? "",
      price: String(pkg.price),
      durationDays: String(pkg.durationDays),
      features: ((pkg.features ?? []) as string[]).join("\n"),
      isActive: pkg.isActive,
      sortOrder: String(pkg.sortOrder),
    });
    setTab("packages");
  }

  async function submit() {
    if (form.name.trim().length < 2) {
      setError("نام بسته الزامی است");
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
      price: Number(form.price) || 0,
      durationDays: Number(form.durationDays) || 1,
      features,
      isActive: form.isActive,
      sortOrder: Number(form.sortOrder) || 0,
    };
    try {
      if (editingId) {
        await apiRequest(`/admin/management-packages/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice("بسته ذخیره شد.");
      } else {
        await apiRequest("/admin/management-packages", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice("بسته ایجاد شد.");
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
      await apiRequest(`/admin/management-packages/${deleteTarget.id}`, {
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

  async function toggleActive(pkg: AdminManagementPackageData) {
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/admin/management-packages/${pkg.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !pkg.isActive }),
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
      title="بسته‌های مدیریت کسب‌وکار"
      subtitle="مدیریت بسته‌هایی مانند شهریه، تعیین قیمت و مدت اعتبار و مشاهده اشتراک‌ها"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 flex gap-1 rounded-xl bg-muted p-1">
        {(
          [
            { value: "packages", label: "بسته‌ها" },
            { value: "subscriptions", label: "اشتراک‌ها" },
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
              {editingId ? "ویرایش بسته" : "بسته جدید"}
            </h3>
            <div className="space-y-3">
              <div>
                <Label htmlFor="mg-name">نام *</Label>
                <Input
                  id="mg-name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="مثال: مدیریت شهریه"
                />
              </div>
              <div>
                <Label htmlFor="mg-slug">نامک (انگلیسی)</Label>
                <Input
                  id="mg-slug"
                  dir="ltr"
                  value={form.slug}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      slug: event.target.value,
                    }))
                  }
                  placeholder="tuition"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="mg-price">قیمت (تومان)</Label>
                  <Input
                    id="mg-price"
                    dir="ltr"
                    inputMode="numeric"
                    value={form.price}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        price: event.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="mg-duration">اعتبار (روز)</Label>
                  <Input
                    id="mg-duration"
                    dir="ltr"
                    inputMode="numeric"
                    value={form.durationDays}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        durationDays: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="mg-desc">توضیحات</Label>
                <Textarea
                  id="mg-desc"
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
                <Label htmlFor="mg-features">ویژگی‌ها (هر خط یک مورد)</Label>
                <Textarea
                  id="mg-features"
                  value={form.features}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      features: event.target.value,
                    }))
                  }
                  placeholder={"مدیریت شهریه‌پردازان\nثبت پرداخت ماهانه"}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="mg-status">وضعیت</Label>
                  <Select
                    id="mg-status"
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
                <div>
                  <Label htmlFor="mg-order">ترتیب</Label>
                  <Input
                    id="mg-order"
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
                  disabled={busy}
                  className="flex-1"
                >
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" />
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
            {loading ? (
              <div className="flex justify-center py-10 text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
              </div>
            ) : packages.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                هنوز بسته‌ای ثبت نشده است.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {packages.map((pkg) => (
                  <li
                    key={pkg.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">
                          {pkg.name}
                        </span>
                        <Badge variant={pkg.isActive ? "success" : "default"}>
                          {pkg.isActive ? "فعال" : "غیرفعال"}
                        </Badge>
                        <Badge variant="outline">
                          {fa(pkg.subscriptionCount)} اشتراک
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span dir="ltr">{pkg.slug}</span>
                        <span>{formatToman(pkg.price)}</span>
                        <span>{fa(pkg.durationDays)} روز</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void toggleActive(pkg)}
                      >
                        {pkg.isActive ? "غیرفعال" : "فعال"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => startEdit(pkg)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setDeleteTarget(pkg)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : loading ? (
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
                  <th className="px-4 py-3 text-start font-medium">مالک</th>
                  <th className="px-4 py-3 text-start font-medium">بسته</th>
                  <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                  <th className="px-4 py-3 text-start font-medium">انقضا</th>
                </tr>
              </thead>
              <tbody>
                {subscriptions.map((sub) => (
                  <tr
                    key={sub.id}
                    className="border-b border-border last:border-0"
                  >
                    <td data-label="کسب‌وکار" className="px-4 py-3">
                      <p className="font-medium">{sub.business.name}</p>
                      <p dir="ltr" className="text-xs text-muted-foreground">
                        {sub.business.slug}
                      </p>
                    </td>
                    <td data-label="مالک" className="px-4 py-3">
                      <p>{sub.business.owner.fullName}</p>
                      <p dir="ltr" className="text-xs text-muted-foreground">
                        {sub.business.owner.phone ?? "—"}
                      </p>
                    </td>
                    <td data-label="بسته" className="px-4 py-3">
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
      )}
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={busy}
        title="تایید حذف بسته مدیریت"
        description={
          deleteTarget
            ? `بسته «${deleteTarget.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </PanelLayout>
  );
}

export default function AdminManagementPackagesPage() {
  return (
    <AdminGate>
      <AdminManagementPackages />
    </AdminGate>
  );
}
