"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Boxes,
  Loader2,
  Package,
  ShoppingCart,
  Truck,
  Wallet,
} from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import {
  apiRequest,
  type StoreData,
  type StoreOverviewData,
} from "@/lib/api";
import { formatStoreDate, orderStatusMap } from "@/lib/store";
import { fa, formatToman } from "@/lib/utils";

function StoreOverview() {
  const [overview, setOverview] = useState<StoreOverviewData | null>(null);
  const [store, setStore] = useState<StoreData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<StoreOverviewData>("/store/overview"),
      apiRequest<StoreData>("/store"),
    ])
      .then(([overviewData, storeData]) => {
        if (!cancelled) {
          setOverview(overviewData);
          setStore(storeData);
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

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {error}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="محصولات"
          value={fa(overview?.products ?? 0)}
          icon={Package}
        />
        <StatCard
          label="سفارش‌ها"
          value={fa(overview?.orders ?? 0)}
          icon={ShoppingCart}
          tone="brand"
        />
        <StatCard
          label="در انتظار ارسال"
          value={fa(overview?.pending ?? 0)}
          icon={Truck}
          tone="warning"
        />
        <StatCard
          label="درآمد"
          value={formatToman(overview?.revenue ?? 0)}
          icon={Wallet}
          tone="success"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>آخرین سفارش‌ها</CardTitle>
            <Link
              href="/store/orders"
              className="text-sm font-medium text-brand hover:underline"
            >
              همه سفارش‌ها
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {overview?.recentOrders.length ? (
              overview.recentOrders.map((order) => {
                const status = orderStatusMap[order.status];
                return (
                  <Link
                    key={order.id}
                    href={`/store/orders/${order.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 hover:bg-muted"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {order.customerName}
                      </p>
                      <p dir="ltr" className="text-xs text-muted-foreground">
                        {order.orderNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {formatToman(order.total)}
                      </span>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </div>
                  </Link>
                );
              })
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                هنوز سفارشی ثبت نشده است.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>فروشگاه شما</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="font-semibold">{store?.name ?? "—"}</p>
              {store?.description ? (
                <p className="mt-1 text-xs leading-6 text-muted-foreground">
                  {store.description}
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <span>موجودی کم: {fa(overview?.lowStock ?? 0)}</span>
              <span>ارسال‌شده: {fa(overview?.shipped ?? 0)}</span>
              <span>فعال: {fa(overview?.activeProducts ?? 0)}</span>
              <span>تأسیس: {formatStoreDate(store?.createdAt)}</span>
            </div>
            <div className="space-y-2 pt-2">
              <Link
                href="/store/products/new"
                className="flex items-center justify-between rounded-xl border border-border px-3 py-2 hover:bg-muted"
              >
                افزودن محصول
                <ArrowLeft className="size-4" />
              </Link>
              <Link
                href="/store/orders/new"
                className="flex items-center justify-between rounded-xl border border-border px-3 py-2 hover:bg-muted"
              >
                ثبت سفارش
                <ArrowLeft className="size-4" />
              </Link>
              <Link
                href="/store/settings"
                className="flex items-center justify-between rounded-xl border border-border px-3 py-2 hover:bg-muted"
              >
                تنظیمات فروشگاه
                <ArrowLeft className="size-4" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/store/products"
          className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm hover:bg-muted"
        >
          <Boxes className="size-4 text-brand" />
          مدیریت محصولات و انبار
        </Link>
        <Link
          href="/store/orders"
          className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm hover:bg-muted"
        >
          <ShoppingCart className="size-4 text-brand" />
          مدیریت سفارش‌ها
        </Link>
        <Link
          href="/business"
          className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm hover:bg-muted"
        >
          <Wallet className="size-4 text-brand" />
          مدیریت اشتراک کسب‌وکارها
        </Link>
      </div>
    </div>
  );
}

export default function StoreDashboardPage() {
  return (
    <StorePage
      title="داشبورد فروشگاه"
      subtitle="نمای کلی محصولات، سفارش‌ها و ارسال‌ها"
    >
      <StoreOverview />
    </StorePage>
  );
}
