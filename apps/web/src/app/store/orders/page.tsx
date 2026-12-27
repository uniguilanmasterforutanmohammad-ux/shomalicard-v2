"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Loader2, Plus } from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiRequest, type OrderData, type OrderStatus } from "@/lib/api";
import { formatStoreDate, orderStatusMap, orderStatusTabs } from "@/lib/store";
import { cn, fa, formatToman } from "@/lib/utils";

function OrdersList() {
  const [status, setStatus] = useState<"" | OrderStatus>("");
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (nextStatus: "" | OrderStatus) => {
    setLoading(true);
    setError("");
    try {
      const query = nextStatus ? `?status=${nextStatus}` : "";
      const data = await apiRequest<OrderData[]>(`/store/orders${query}`);
      setOrders(data);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(status);
  }, [load, status]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
          {orderStatusTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatus(tab.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                status === tab.value
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <Link href="/store/orders/new">
          <Button>
            <Plus className="size-4" />
            ثبت سفارش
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
      ) : orders.length === 0 ? (
        <Card className="px-6 py-14 text-center text-sm text-muted-foreground">
          سفارشی با این وضعیت وجود ندارد.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="responsive-table">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">شماره سفارش</th>
                  <th className="px-4 py-3 text-start font-medium">مشتری</th>
                  <th className="px-4 py-3 text-start font-medium">مبلغ</th>
                  <th className="px-4 py-3 text-start font-medium">وضعیت</th>
                  <th className="px-4 py-3 text-start font-medium">تاریخ</th>
                  <th className="px-4 py-3 text-start font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const badge = orderStatusMap[order.status];
                  return (
                    <tr
                      key={order.id}
                      className="border-b border-border last:border-0 hover:bg-muted/40"
                    >
                      <td
                        data-label="شماره سفارش"
                        dir="ltr"
                        className="px-4 py-3 text-xs"
                      >
                        {order.orderNumber}
                      </td>
                      <td data-label="مشتری" className="px-4 py-3">
                        <p className="font-medium">{order.customerName}</p>
                        <p dir="ltr" className="text-xs text-muted-foreground">
                          {order.customerPhone}
                        </p>
                      </td>
                      <td data-label="مبلغ" className="px-4 py-3">
                        {formatToman(order.total)}
                      </td>
                      <td data-label="وضعیت" className="px-4 py-3">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </td>
                      <td
                        data-label="تاریخ"
                        className="px-4 py-3 text-xs text-muted-foreground"
                      >
                        {formatStoreDate(order.createdAt)}
                      </td>
                      <td data-label="عملیات" className="px-4 py-3">
                        <Link href={`/store/orders/${order.id}`}>
                          <Button size="sm" variant="secondary">
                            <Eye className="size-4" />
                            جزئیات
                          </Button>
                        </Link>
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
        {fa(orders.length)} سفارش نمایش داده شد.
      </p>
    </div>
  );
}

export default function StoreOrdersPage() {
  return (
    <StorePage title="سفارش‌ها" subtitle="پیگیری سفارش‌ها و وضعیت ارسال">
      <OrdersList />
    </StorePage>
  );
}
