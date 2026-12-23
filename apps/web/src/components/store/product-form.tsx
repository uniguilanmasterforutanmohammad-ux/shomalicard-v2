"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { apiRequest, type ProductData } from "@/lib/api";

interface FormState {
  name: string;
  price: string;
  compareAtPrice: string;
  sku: string;
  stock: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
}

const EMPTY: FormState = {
  name: "",
  price: "",
  compareAtPrice: "",
  sku: "",
  stock: "0",
  description: "",
  imageUrl: "",
  isActive: true,
};

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const editing = Boolean(productId);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!productId) {
      return;
    }
    let cancelled = false;
    apiRequest<ProductData>(`/store/products/${productId}`)
      .then((product) => {
        if (cancelled) {
          return;
        }
        const images = (product.images ?? []) as string[];
        setForm({
          name: product.name,
          price: String(product.price),
          compareAtPrice:
            product.compareAtPrice === null ||
            product.compareAtPrice === undefined
              ? ""
              : String(product.compareAtPrice),
          sku: product.sku ?? "",
          stock: String(product.stock),
          description: product.description ?? "",
          imageUrl: images[0] ?? "",
          isActive: product.isActive,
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
  }, [productId]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit() {
    if (form.name.trim().length < 2) {
      setError("نام محصول الزامی است");
      return;
    }
    if (form.price === "" || Number(form.price) < 0) {
      setError("قیمت محصول الزامی است");
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      price: Number(form.price),
      ...(form.compareAtPrice !== ""
        ? { compareAtPrice: Number(form.compareAtPrice) }
        : {}),
      ...(form.sku.trim() ? { sku: form.sku.trim() } : {}),
      stock: Number(form.stock) || 0,
      ...(form.description.trim()
        ? { description: form.description.trim() }
        : {}),
      ...(form.imageUrl ? { images: [form.imageUrl] } : {}),
      isActive: form.isActive,
    };
    try {
      if (editing) {
        await apiRequest(`/store/products/${productId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/store/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      router.push("/store/products");
      router.refresh();
    } catch (caught) {
      setError((caught as Error).message);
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
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="p-name">نام محصول *</Label>
          <Input
            id="p-name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="مثال: کفش ورزشی"
          />
        </div>
        <div>
          <Label htmlFor="p-price">قیمت (تومان) *</Label>
          <Input
            id="p-price"
            dir="ltr"
            inputMode="numeric"
            value={form.price}
            onChange={(event) => update("price", event.target.value)}
            placeholder="150000"
          />
        </div>
        <div>
          <Label htmlFor="p-compare">قیمت قبل از تخفیف</Label>
          <Input
            id="p-compare"
            dir="ltr"
            inputMode="numeric"
            value={form.compareAtPrice}
            onChange={(event) => update("compareAtPrice", event.target.value)}
            placeholder="اختیاری"
          />
        </div>
        <div>
          <Label htmlFor="p-sku">کد کالا (SKU)</Label>
          <Input
            id="p-sku"
            dir="ltr"
            value={form.sku}
            onChange={(event) => update("sku", event.target.value)}
            placeholder="اختیاری"
          />
        </div>
        <div>
          <Label htmlFor="p-stock">موجودی انبار *</Label>
          <Input
            id="p-stock"
            dir="ltr"
            inputMode="numeric"
            value={form.stock}
            onChange={(event) => update("stock", event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="p-status">وضعیت</Label>
          <Select
            id="p-status"
            value={form.isActive ? "1" : "0"}
            onChange={(event) =>
              update("isActive", event.target.value === "1")
            }
          >
            <option value="1">فعال</option>
            <option value="0">غیرفعال</option>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="p-desc">توضیحات</Label>
          <Textarea
            id="p-desc"
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="توضیحات محصول"
          />
        </div>
        <ImageUpload
          label="تصویر محصول"
          value={form.imageUrl || null}
          onChange={(url) => update("imageUrl", url ?? "")}
          className="sm:col-span-2"
        />
      </div>

      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/store/products")}
        >
          انصراف
        </Button>
        <Button type="button" onClick={() => void submit()} disabled={saving}>
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          {editing ? "ذخیره تغییرات" : "ثبت محصول"}
        </Button>
      </div>
    </div>
  );
}
