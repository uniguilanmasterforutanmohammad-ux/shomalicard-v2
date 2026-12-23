"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Loader2, Truck } from "lucide-react";
import { StorePage } from "@/components/store/store-page";
import { RahyabShipmentCard } from "@/components/store/rahyab-shipment-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiRequest, type OrderData, type OrderStatus } from "@/lib/api";
import { deliveryModeMap, formatStoreDate, orderStatusMap } from "@/lib/store";
import { fa, formatToman } from "@/lib/utils";

const NEXT_ACTIONS: Array<{
  status: OrderStatus;
  label: string;
  variant: "primary" | "secondary" | "outline" | "danger";
}> = [
  { status: "PAID", label: "ثبت پرداخت", variant: "secondary" },
  { status: "SHIPPED", label: "ثبت ارسال", variant: "primary" },
  { status: "DELIVERED", label: "تحویل شد", variant: "outline" },
  { status: "CANCELED", label: "لغو سفارش", variant: "danger" },
];

function OrderDetail({ id }: { id: string }) {
  const [order, setOrder] = useState<OrderData | null>(null);
  const [carrier, setCarrier] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest<OrderData>(`/store/orders/${id}`);
      setOrder(data);
      setCarrier(data.carrier ?? "");
      setTrackingCode(data.trackingCode ?? "");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeStatus(status: OrderStatus) {
    setBusy(true);
    setError("");
    try {
      const updated = await apiRequest<OrderData>(
        `/store/orders/${id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            ...(status === "SHIPPED"
              ? {
                  ...(carrier.trim() ? { carrier: carrier.trim() } : {}),
                  ...(trackingCode.trim()
                    ? { trackingCode: trackingCode.trim() }
                    : {}),
                }
              : {}),
          }),
        },
      );
      setOrder(updated);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-destructive">{error || "سفارش یافت نشد"}</p>
        <Link
          href="/store/orders"
          className="mt-3 inline-flex items-center gap-1 text-sm text-brand hover:underline"
        >
          <ArrowRight className="size-4" />
          بازگشت به سفارش‌ها
        </Link>
      </Card>
    );
  }

  const badge = orderStatusMap[order.status];

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link
              href="/store/orders"
              className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowRight className="size-3.5" />
              بازگشت به سفارش‌ها
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h3 dir="ltr" className="text-lg font-semibold">
                {order.orderNumber}
              </h3>
              <Badge variant={badge.variant}>{badge.label}</Badge>
              <Badge variant="outline">
                {deliveryModeMap[order.deliveryMode]?.label ?? "پیک کسب‌وکار"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              ثبت: {formatStoreDate(order.createdAt)}
            </p>
          </div>
          <div className="text-end">
            <div className="text-xs text-muted-foreground">مبلغ کل</div>
            <div className="text-lg font-bold">{formatToman(order.total)}</div>
          </div>
        </div>
      </Card>

      {error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h4 className="mb-3 text-sm font-semibold">اقلام سفارش</h4>
          <ul className="divide-y divide-border">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {fa(item.quantity)} × {formatToman(item.price)}
                  </p>
                </div>
                <span className="font-medium">
                  {formatToman(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h4 className="mb-3 text-sm font-semibold">مشتری</h4>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">نام</dt>
              <dd>{order.customerName}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">تماس</dt>
              <dd dir="ltr">{order.customerPhone}</dd>
            </div>
            {order.customerAddress ? (
              <div>
                <dt className="text-xs text-muted-foreground">آدرس</dt>
                <dd className="leading-6">{order.customerAddress}</dd>
              </div>
            ) : null}
            {order.note ? (
              <div>
                <dt className="text-xs text-muted-foreground">یادداشت</dt>
                <dd className="leading-6">{order.note}</dd>
              </div>
            ) : null}
          </dl>
        </Card>
      </div>

      <Card className="p-5">
        <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Truck className="size-4" />
          وضعیت و پیک کسب‌وکار
        </h4>
        {order.deliveryMode === "RAHYAB" ? (
          <p className="mb-3 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
            ارسال این سفارش به رهیاب سپرده شده است؛ وضعیت ارسال از کارت «ارسال با
            رهیاب» به‌روزرسانی می‌شود.
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="carrier">شرکت حمل</Label>
            <Input
              id="carrier"
              value={carrier}
              onChange={(event) => setCarrier(event.target.value)}
              placeholder="مثال: پست پیشتاز"
            />
          </div>
          <div>
            <Label htmlFor="tracking">کد رهگیری</Label>
            <Input
              id="tracking"
              dir="ltr"
              value={trackingCode}
              onChange={(event) => setTrackingCode(event.target.value)}
            />
          </div>
        </div>
        {order.shippedAt ? (
          <p className="mt-3 text-xs text-muted-foreground">
            تاریخ ارسال: {formatStoreDate(order.shippedAt)}
            {order.carrier ? ` · ${order.carrier}` : ""}
            {order.trackingCode ? ` · ${order.trackingCode}` : ""}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {NEXT_ACTIONS.map((action) => (
            <Button
              key={action.status}
              variant={action.variant}
              size="sm"
              disabled={busy || order.status === action.status}
              onClick={() => void changeStatus(action.status)}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </Card>

      {order.deliveryMode === "RAHYAB" ? (
        <RahyabShipmentCard order={order} onChanged={() => void load()} />
      ) : null}
    </div>
  );
}

export default function StoreOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  return (
    <StorePage title="جزئیات سفارش" subtitle="مدیریت وضعیت و ارسال سفارش">
      {id ? <OrderDetail id={id} /> : null}
    </StorePage>
  );
}
