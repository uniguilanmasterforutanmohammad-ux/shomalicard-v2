"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { apiRequest, type ProductData } from "@/lib/api";
import { formatToman } from "@/lib/utils";

interface LineItem {
  productId: string;
  quantity: string;
}

function NewOrderForm() {
  const router = useRouter();
  const [products, setProducts] = useState<ProductData[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [note, setNote] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<"SELF" | "RAHYAB">("SELF");
  const [items, setItems] = useState<LineItem[]>([{ productId: "", quantity: "1" }]);

  useEffect(() => {
    let cancelled = false;
    apiRequest<ProductData[]>("/store/products")
      .then((data) => {
        if (!cancelled) {
          setProducts(data.filter((product) => product.isActive));
        }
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

  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  const total = items.reduce((sum, item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      return sum;
    }
    return sum + product.price * (Number(item.quantity) || 0);
  }, 0);

  function updateItem(index: number, patch: Partial<LineItem>) {
    setItems((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function addItem() {
    setItems((current) => [...current, { productId: "", quantity: "1" }]);
  }

  function removeItem(index: number) {
    setItems((current) =>
      current.length === 1 ? current : current.filter((_, i) => i !== index),
    );
  }

  async function submit() {
    const validItems = items.filter(
      (item) => item.productId && Number(item.quantity) > 0,
    );
    if (customerName.trim().length < 2) {
      setError("نام مشتری الزامی است");
      return;
    }
    if (customerPhone.trim().length < 8) {
      setError("شماره تماس مشتری الزامی است");
      return;
    }
    if (validItems.length === 0) {
      setError("حداقل یک محصول انتخاب کنید");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const order = await apiRequest<{ id: string }>("/store/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          ...(customerAddress.trim()
            ? { customerAddress: customerAddress.trim() }
            : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
          deliveryMode,
          items: validItems.map((item) => ({
            productId: item.productId,
            quantity: Number(item.quantity),
          })),
        }),
      });
      router.push(`/store/orders/${order.id}`);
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
    <div className="space-y-5">
      <Card className="p-5">
        <h3 className="mb-4 text-sm font-semibold">اطلاعات مشتری</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="c-name">نام مشتری *</Label>
            <Input
              id="c-name"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="c-phone">شماره تماس *</Label>
            <Input
              id="c-phone"
              dir="ltr"
              inputMode="tel"
              value={customerPhone}
              onChange={(event) => setCustomerPhone(event.target.value)}
              placeholder="09123456789"
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="c-address">آدرس</Label>
            <Input
              id="c-address"
              value={customerAddress}
              onChange={(event) => setCustomerAddress(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="c-delivery">روش ارسال</Label>
            <Select
              id="c-delivery"
              value={deliveryMode}
              onChange={(event) =>
                setDeliveryMode(event.target.value as "SELF" | "RAHYAB")
              }
            >
              <option value="SELF">پیک کسب‌وکار (ارسال با پیک خودم)</option>
              <option value="RAHYAB">رهیاب (ثبت ارسال پس از ثبت سفارش)</option>
            </Select>
            {deliveryMode === "RAHYAB" ? (
              <p className="mt-1 text-xs text-muted-foreground">
                پس از ثبت سفارش، در صفحه جزئیات، آدرس و موقعیت مبدأ/مقصد را وارد
                کرده و ارسال را در رهیاب ثبت کنید.
              </p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="c-note">یادداشت</Label>
            <Textarea
              id="c-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="min-h-20"
            />
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold">اقلام سفارش</h3>
          <Button size="sm" variant="outline" onClick={addItem}>
            <Plus className="size-4" />
            افزودن قلم
          </Button>
        </div>
        <div className="space-y-3">
          {items.map((item, index) => {
            const product = productMap.get(item.productId);
            return (
              <div key={index} className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Label>محصول</Label>
                  <Select
                    value={item.productId}
                    onChange={(event) =>
                      updateItem(index, { productId: event.target.value })
                    }
                  >
                    <option value="">انتخاب محصول</option>
                    {products.map((option) => (
                      <option
                        key={option.id}
                        value={option.id}
                        disabled={option.stock <= 0}
                      >
                        {option.name} — {formatToman(option.price)} (موجودی{" "}
                        {option.stock})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-24">
                  <Label>تعداد</Label>
                  <Input
                    dir="ltr"
                    inputMode="numeric"
                    value={item.quantity}
                    onChange={(event) =>
                      updateItem(index, { quantity: event.target.value })
                    }
                  />
                </div>
                <div className="w-32 pb-2 text-sm text-muted-foreground">
                  {product
                    ? formatToman(product.price * (Number(item.quantity) || 0))
                    : "—"}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => removeItem(index)}
                  disabled={items.length === 1}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
          <span className="text-sm text-muted-foreground">مبلغ کل</span>
          <span className="text-lg font-bold">{formatToman(total)}</span>
        </div>
      </Card>

      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => router.push("/store/orders")}>
          انصراف
        </Button>
        <Button onClick={() => void submit()} disabled={saving}>
          {saving ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          ثبت سفارش
        </Button>
      </div>
    </div>
  );
}

export default function NewOrderPage() {
  return (
    <StorePage title="ثبت سفارش" subtitle="ثبت سفارش دستی برای مشتری">
      <NewOrderForm />
    </StorePage>
  );
}
