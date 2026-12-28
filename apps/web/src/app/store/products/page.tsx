"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Loader2,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { apiRequest, type ProductData } from "@/lib/api";
import { fa, formatToman } from "@/lib/utils";

function ProductsList() {
  const [products, setProducts] = useState<ProductData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductData | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<ProductData[]>("/store/products");
      setProducts(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function adjust(id: string, delta: number) {
    setBusy(id);
    setError("");
    try {
      const updated = await apiRequest<ProductData>(
        `/store/products/${id}/stock`,
        { method: "POST", body: JSON.stringify({ delta }) },
      );
      setProducts((current) =>
        current.map((item) => (item.id === id ? updated : item)),
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!deleteTarget) {
      return;
    }
    const id = deleteTarget.id;
    setBusy(id);
    setError("");
    try {
      await apiRequest(`/store/products/${id}`, { method: "DELETE" });
      setProducts((current) => current.filter((item) => item.id !== id));
      setDeleteTarget(null);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          محصولات فروشگاه و موجودی انبار را مدیریت کنید.
        </p>
        <Link href="/store/products/new">
          <Button>
            <Plus className="size-4" />
            محصول جدید
          </Button>
        </Link>
      </div>

      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-12 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : products.length === 0 ? (
        <Card className="px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">هنوز محصولی ثبت نشده است.</p>
          <Link href="/store/products/new" className="mt-4 inline-block">
            <Button>ثبت اولین محصول</Button>
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">محصول</th>
                  <th className="px-4 py-3 text-start font-medium">قیمت</th>
                  <th className="px-4 py-3 text-start font-medium">موجودی</th>
                  <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                  <th className="px-4 py-3 text-start font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const images = (product.images ?? []) as string[];
                  return (
                    <tr
                      key={product.id}
                      className="border-b border-border last:border-0 hover:bg-muted/40"
                    >
                      <td data-label="محصول" className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                            {images[0] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={images[0]}
                                alt={product.name}
                                width={40}
                                height={40}
                                loading="lazy"
                                decoding="async"
                                className="size-full object-cover"
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium">{product.name}</p>
                            {product.sku ? (
                              <p dir="ltr" className="text-xs text-muted-foreground">
                                {product.sku}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td data-label="قیمت" className="px-4 py-3">
                        {formatToman(product.price)}
                      </td>
                      <td data-label="موجودی" className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy === product.id || product.stock <= 0}
                            onClick={() => void adjust(product.id, -1)}
                          >
                            <Minus className="size-3.5" />
                          </Button>
                          <span
                            className={
                              product.stock <= 5
                                ? "min-w-8 text-center font-semibold text-destructive"
                                : "min-w-8 text-center font-semibold"
                            }
                          >
                            {fa(product.stock)}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy === product.id}
                            onClick={() => void adjust(product.id, 1)}
                          >
                            <Plus className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                      <td data-label="وضعیت" className="px-4 py-3">
                        <Badge variant={product.isActive ? "success" : "default"}>
                          {product.isActive ? "فعال" : "غیرفعال"}
                        </Badge>
                      </td>
                      <td data-label="عملیات" className="px-4 py-3">
                        <div className="flex gap-1">
                          <Link href={`/store/products/${product.id}/edit`}>
                            <Button size="sm" variant="ghost">
                              <Pencil className="size-4" />
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy === product.id}
                            onClick={() => setDeleteTarget(product)}
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">
        {fa(products.length)} محصول ثبت شده است.
      </p>
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        busy={busy !== null}
        title="تایید حذف محصول"
        description={
          deleteTarget
            ? `محصول «${deleteTarget.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`
            : undefined
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}

export default function StoreProductsPage() {
  return (
    <StorePage title="محصولات" subtitle="مدیریت کالاها و موجودی انبار">
      <ProductsList />
    </StorePage>
  );
}
