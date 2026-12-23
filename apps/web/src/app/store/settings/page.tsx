"use client";

import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input, Label, Textarea } from "@/components/ui/input";
import { apiRequest, type StoreData } from "@/lib/api";

function StoreSettingsForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    name: "",
    description: "",
    logoUrl: "",
    phone: "",
    address: "",
  });

  useEffect(() => {
    let cancelled = false;
    apiRequest<StoreData>("/store")
      .then((store) => {
        if (cancelled) {
          return;
        }
        setForm({
          name: store.name,
          description: store.description ?? "",
          logoUrl: store.logoUrl ?? "",
          phone: store.phone ?? "",
          address: store.address ?? "",
        });
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit() {
    if (form.name.trim().length < 2) {
      setError("نام فروشگاه الزامی است");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/store", {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim(),
          logoUrl: form.logoUrl,
          phone: form.phone.trim(),
          address: form.address.trim(),
        }),
      });
      setNotice("تنظیمات فروشگاه ذخیره شد.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  return (
    <Card className="p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="s-name">نام فروشگاه *</Label>
          <Input
            id="s-name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="s-phone">شماره تماس</Label>
          <Input
            id="s-phone"
            dir="ltr"
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="s-address">آدرس</Label>
          <Input
            id="s-address"
            value={form.address}
            onChange={(event) => update("address", event.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="s-desc">توضیحات</Label>
          <Textarea
            id="s-desc"
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
          />
        </div>
        <ImageUpload
          label="لوگوی فروشگاه"
          value={form.logoUrl || null}
          onChange={(url) => update("logoUrl", url ?? "")}
          className="sm:col-span-2"
        />
      </div>

      {error ? (
        <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-4 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      <div className="mt-4 flex justify-end">
        <Button onClick={() => void submit()} disabled={saving}>
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          ذخیره تنظیمات
        </Button>
      </div>
    </Card>
  );
}

export default function StoreSettingsPage() {
  return (
    <StorePage title="تنظیمات فروشگاه" subtitle="اطلاعات و هویت فروشگاه">
      <StoreSettingsForm />
    </StorePage>
  );
}
