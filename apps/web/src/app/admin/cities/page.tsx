"use client";

import { useCallback, useEffect, useState } from "react";
import { Inbox, Loader2, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { TaxonomyRequests } from "@/components/admin/taxonomy-requests";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PanelTabs } from "@/components/layout/panel-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { apiRequest, type CityData } from "@/lib/api";
import { fa } from "@/lib/utils";

interface FormState {
  name: string;
  province: string;
  isActive: boolean;
  sortOrder: string;
}

const EMPTY: FormState = {
  name: "",
  province: "",
  isActive: true,
  sortOrder: "0",
};

type Tab = "cities" | "requests";

const tabs: Array<{ key: Tab; label: string; icon: typeof MapPin }> = [
  { key: "cities", label: "شهرها", icon: MapPin },
  { key: "requests", label: "درخواست‌های افزودن", icon: Inbox },
];

function AdminCities() {
  const [tab, setTab] = useState<Tab>("cities");
  const [items, setItems] = useState<CityData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [deleteTarget, setDeleteTarget] = useState<CityData | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<CityData[]>("/admin/cities");
      setItems(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function startEdit(city: CityData) {
    setEditingId(city.id);
    setForm({
      name: city.name,
      province: city.province ?? "",
      isActive: city.isActive ?? true,
      sortOrder: String(city.sortOrder ?? 0),
    });
  }

  async function submit() {
    if (form.name.trim().length < 2) {
      setError("نام شهر باید حداقل ۲ کاراکتر باشد");
      return;
    }
    setBusy(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      province: form.province.trim(),
      isActive: form.isActive,
      sortOrder: Number(form.sortOrder) || 0,
    };
    try {
      if (editingId) {
        await apiRequest(`/admin/cities/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/admin/cities", {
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
      await apiRequest(`/admin/cities/${deleteTarget.id}`, {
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

  return (
    <PanelLayout
      variant="admin"
      title="شهرها"
      subtitle="افزودن، ویرایش و حذف شهرهای قابل انتخاب"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <PanelTabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "requests" ? (
        <TaxonomyRequests type="CITY" />
      ) : (
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <h3 className="mb-4 text-sm font-semibold">
            {editingId ? "ویرایش شهر" : "شهر جدید"}
          </h3>
          <div className="space-y-3">
            <div>
              <Label htmlFor="city-name">نام *</Label>
              <Input
                id="city-name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="مثال: رشت"
              />
            </div>
            <div>
              <Label htmlFor="city-province">استان</Label>
              <Input
                id="city-province"
                value={form.province}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    province: event.target.value,
                  }))
                }
                placeholder="مثال: گیلان"
              />
            </div>
            <div>
              <Label htmlFor="city-status">وضعیت</Label>
              <Select
                id="city-status"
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
              <Label htmlFor="city-order">ترتیب نمایش</Label>
              <Input
                id="city-order"
                type="number"
                min={0}
                dir="ltr"
                value={form.sortOrder}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    sortOrder: event.target.value,
                  }))
                }
              />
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
          {error ? (
            <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {loading ? (
            <div className="flex justify-center py-10 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              هنوز شهری ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((city) => (
                <li
                  key={city.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {city.name}
                      </span>
                      {city.province ? (
                        <Badge variant="outline">{city.province}</Badge>
                      ) : null}
                      <Badge variant={city.isActive ? "success" : "default"}>
                        {city.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                      <Badge variant="outline">
                        {fa(city._count?.businesses ?? 0)} کسب‌وکار
                      </Badge>
                    </div>
                    <div dir="ltr" className="truncate text-xs text-muted-foreground">
                      {city.slug}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => startEdit(city)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => setDeleteTarget(city)}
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
      )}
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={busy}
        title="تایید حذف شهر"
        description={
          deleteTarget
            ? `شهر «${deleteTarget.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </PanelLayout>
  );
}

export default function AdminCitiesPage() {
  return (
    <AdminGate>
      <AdminCities />
    </AdminGate>
  );
}
