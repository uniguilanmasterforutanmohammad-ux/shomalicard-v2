"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";
import { AdminGate } from "@/components/admin/admin-gate";
import { PanelLayout } from "@/components/layout/panel-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiRequest, type AiModelData } from "@/lib/api";
import { fa } from "@/lib/utils";

interface ModelForm {
  modelId: string;
  displayName: string;
  baseUrl: string;
  isActive: boolean;
  isDefault: boolean;
  sortOrder: string;
}

const emptyForm: ModelForm = {
  modelId: "",
  displayName: "",
  baseUrl: "",
  isActive: true,
  isDefault: false,
  sortOrder: "0",
};

function AdminAiModelsContent() {
  const [models, setModels] = useState<AiModelData[]>([]);
  const [form, setForm] = useState<ModelForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<AiModelData[]>("/admin/ai/models");
      setModels(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  function editModel(model: AiModelData) {
    setEditingId(model.id);
    setForm({
      modelId: model.modelId,
      displayName: model.displayName,
      baseUrl: model.baseUrl ?? "",
      isActive: model.isActive,
      isDefault: model.isDefault,
      sortOrder: String(model.sortOrder),
    });
  }

  async function save() {
    setBusy("save");
    setError("");
    setNotice("");
    try {
      const payload = {
        modelId: form.modelId.trim(),
        displayName: form.displayName.trim(),
        ...(form.baseUrl.trim() ? { baseUrl: form.baseUrl.trim() } : {}),
        isActive: form.isActive,
        isDefault: form.isDefault,
        sortOrder: Number(form.sortOrder) || 0,
      };
      if (editingId) {
        await apiRequest(`/admin/ai/models/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice("مدل هوش مصنوعی ویرایش شد.");
      } else {
        await apiRequest("/admin/ai/models", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice("مدل هوش مصنوعی جدید اضافه شد.");
      }
      resetForm();
      await load();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PanelLayout
      variant="admin"
      title="مدل‌های هوش مصنوعی"
      subtitle="مدیریت مدل‌های چابکان برای ساخت بنر تبلیغاتی"
      userName="مدیر سامانه"
      roleLabel="ادمین"
    >
      <div className="mb-4 rounded-xl border border-brand/30 bg-brand/5 px-4 py-3 text-xs leading-6 text-muted-foreground">
        مدل پیش‌فرض اولیه{" "}
        <span dir="ltr" className="font-mono text-foreground">
          deepseek/deepseek-v4.1-flash-1214
        </span>{" "}
        است. شناسه دقیق مدل‌های فعال سرویس چابکان را می‌توانید با درخواست{" "}
        <span dir="ltr" className="font-mono text-foreground">
          GET https://ai.chabokan.net/v1/models
        </span>{" "}
        و کلید API بررسی کنید.
      </div>

      {error ? (
        <p className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          <CheckCircle2 className="size-4" strokeWidth={1.75} />
          {notice}
        </p>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-brand" strokeWidth={1.75} />
              {editingId ? "ویرایش مدل" : "افزودن مدل جدید"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="ai-model-id">شناسه مدل (Model ID)</Label>
              <Input
                id="ai-model-id"
                dir="ltr"
                value={form.modelId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    modelId: event.target.value,
                  }))
                }
                placeholder="deepseek/deepseek-v4.1-flash-1214"
              />
            </div>
            <div>
              <Label htmlFor="ai-model-name">نام نمایشی</Label>
              <Input
                id="ai-model-name"
                value={form.displayName}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    displayName: event.target.value,
                  }))
                }
                placeholder="DeepSeek V4.1 Flash"
              />
            </div>
            <div>
              <Label htmlFor="ai-model-base-url">
                آدرس پایه (اختیاری)
              </Label>
              <Input
                id="ai-model-base-url"
                dir="ltr"
                value={form.baseUrl}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    baseUrl: event.target.value,
                  }))
                }
                placeholder="https://ai.chabokan.net/v1"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                اگر خالی باشد از مقدار CHABOKAN_AI_BASE_URL استفاده می‌شود.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ai-model-sort">ترتیب</Label>
                <Input
                  id="ai-model-sort"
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
              <div className="space-y-2 pt-7">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        isActive: event.target.checked,
                      }))
                    }
                  />
                  فعال
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        isDefault: event.target.checked,
                      }))
                    }
                  />
                  مدل پیش‌فرض
                </label>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void save()} loading={busy === "save"}>
                <Save className="size-4" />
                {editingId ? "ذخیره ویرایش" : "افزودن مدل"}
              </Button>
              {editingId ? (
                <Button variant="outline" onClick={resetForm}>
                  انصراف
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load()}
              loading={loading}
            >
              <RefreshCw className="size-4" />
              بروزرسانی
            </Button>
          </div>
          {loading ? (
            <div className="flex justify-center py-12 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : models.length === 0 ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              هنوز مدلی تعریف نشده است.
            </Card>
          ) : (
            models.map((model) => (
              <Card key={model.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{model.displayName}</h3>
                      <Badge variant={model.isActive ? "success" : "default"}>
                        {model.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                      {model.isDefault ? (
                        <Badge variant="brand">پیش‌فرض</Badge>
                      ) : null}
                    </div>
                    <p
                      dir="ltr"
                      className="mt-1 break-all font-mono text-xs text-muted-foreground"
                    >
                      {model.modelId}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      سرویس‌دهنده: {model.provider} · ترتیب:{" "}
                      {fa(model.sortOrder)}
                    </p>
                    {model.baseUrl ? (
                      <p
                        dir="ltr"
                        className="mt-1 break-all text-xs text-muted-foreground"
                      >
                        {model.baseUrl}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => editModel(model)}
                  >
                    ویرایش
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </PanelLayout>
  );
}

export default function AdminAiModelsPage() {
  return (
    <AdminGate>
      <AdminAiModelsContent />
    </AdminGate>
  );
}
