"use client";

import { createElement, useCallback, useEffect, useState } from "react";
import { Inbox, Loader2, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { TaxonomyRequests } from "@/components/admin/taxonomy-requests";
import { PanelLayout } from "@/components/layout/panel-layout";
import { PanelTabs } from "@/components/layout/panel-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input, Label } from "@/components/ui/input";
import { apiRequest, type CategoryData } from "@/lib/api";
import { CATEGORY_ICON_NAMES, categoryIconFor } from "@/lib/category-icons";
import { fa } from "@/lib/utils";

interface FormState {
  name: string;
  icon: string;
  sortOrder: string;
}

const EMPTY: FormState = { name: "", icon: "", sortOrder: "0" };

type Tab = "categories" | "requests";

const tabs: Array<{ key: Tab; label: string; icon: typeof Tags }> = [
  { key: "categories", label: "دسته‌بندی‌ها", icon: Tags },
  { key: "requests", label: "درخواست‌های افزودن", icon: Inbox },
];

function AdminCategories() {
  const [tab, setTab] = useState<Tab>("categories");
  const [items, setItems] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [deleteTarget, setDeleteTarget] = useState<CategoryData | null>(null);
  const previewIcon = categoryIconFor({ slug: form.name, icon: form.icon });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<CategoryData[]>("/admin/categories");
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

  function startEdit(category: CategoryData) {
    setEditingId(category.id);
    setForm({
      name: category.name,
      icon: category.icon ?? "",
      sortOrder: String(category.sortOrder ?? 0),
    });
  }

  async function submit() {
    if (form.name.trim().length < 2) {
      setError("نام دسته‌بندی باید حداقل ۲ کاراکتر باشد");
      return;
    }
    setBusy(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      ...(form.icon.trim() ? { icon: form.icon.trim() } : {}),
      sortOrder: Number(form.sortOrder) || 0,
    };
    try {
      if (editingId) {
        await apiRequest(`/admin/categories/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/admin/categories", {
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
      await apiRequest(`/admin/categories/${deleteTarget.id}`, {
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
      title="دسته‌بندی‌ها"
      subtitle="افزودن، ویرایش و حذف دسته‌بندی کسب‌وکارها"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <PanelTabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "requests" ? (
        <TaxonomyRequests type="CATEGORY" />
      ) : (
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <h3 className="mb-4 text-sm font-semibold">
            {editingId ? "ویرایش دسته‌بندی" : "دسته‌بندی جدید"}
          </h3>
          <div className="space-y-3">
            <div>
              <Label htmlFor="cat-name">نام *</Label>
              <Input
                id="cat-name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="مثال: رستوران"
              />
            </div>
            <div>
              <Label htmlFor="cat-icon">آیکن (اختیاری)</Label>
              <div className="flex items-center gap-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                  {createElement(previewIcon, {
                    className: "size-4",
                    strokeWidth: 1.75,
                  })}
                </span>
                <Input
                  id="cat-icon"
                  list="category-icon-options"
                  dir="ltr"
                  value={form.icon}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      icon: event.target.value,
                    }))
                  }
                  placeholder="Home / Store / ..."
                />
              </div>
              <datalist id="category-icon-options">
                {CATEGORY_ICON_NAMES.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <p className="mt-1 text-[11px] text-muted-foreground">
                نام آیکون از Lucide؛ اگر خالی بماند از روی نام دسته انتخاب
                می‌شود.
              </p>
            </div>
            <div>
              <Label htmlFor="cat-order">ترتیب نمایش</Label>
              <Input
                id="cat-order"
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
              هنوز دسته‌بندی‌ای ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((category) => (
                <li
                  key={category.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {category.name}
                      </span>
                      <Badge variant="outline">{fa(category.count)} کسب‌وکار</Badge>
                    </div>
                    <div dir="ltr" className="truncate text-xs text-muted-foreground">
                      {category.slug}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => startEdit(category)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => setDeleteTarget(category)}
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
        title="تایید حذف دسته‌بندی"
        description={
          deleteTarget
            ? `دسته‌بندی «${deleteTarget.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </PanelLayout>
  );
}

export default function AdminCategoriesPage() {
  return (
    <AdminGate>
      <AdminCategories />
    </AdminGate>
  );
}
