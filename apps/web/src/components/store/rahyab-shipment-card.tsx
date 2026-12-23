"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  Send,
  Truck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  LocationPicker,
  type LatLng,
} from "@/components/store/location-picker";
import {
  apiRequest,
  type DeliveryCityData,
  type DeliveryQuoteData,
  type DeliverySettingData,
  type OrderData,
  type StoreData,
} from "@/lib/api";
import { rahyabStatusMap, vehicleTypeMap } from "@/lib/store";
import { formatToman } from "@/lib/utils";

interface ShipmentForm {
  cityId: string;
  vehicleType: "MOTORCYCLE" | "VAN";
  pickupAddress: string;
  pickup: LatLng | null;
  dropoffAddress: string;
  dropoff: LatLng | null;
  packageDescription: string;
  packageWeightKg: string;
  paymentMethod: "CASH" | "ONLINE" | "BUSINESS_CREDIT";
  contactPhone: string;
}

export function RahyabShipmentCard({
  order,
  onChanged,
}: {
  order: OrderData;
  onChanged: () => void;
}) {
  const [setting, setSetting] = useState<DeliverySettingData | null>(null);
  const [cities, setCities] = useState<DeliveryCityData[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [quote, setQuote] = useState<DeliveryQuoteData | null>(null);
  const [form, setForm] = useState<ShipmentForm>({
    cityId: "",
    vehicleType: "MOTORCYCLE",
    pickupAddress: "",
    pickup: null,
    dropoffAddress: "",
    dropoff: null,
    packageDescription: "",
    packageWeightKg: "",
    paymentMethod: "CASH",
    contactPhone: "",
  });

  const ready = Boolean(
    setting?.isEnabled && setting.hasApiKey && setting.hasSigningSecret,
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [settingData, storeData] = await Promise.all([
        apiRequest<DeliverySettingData>("/store/delivery/setting"),
        apiRequest<StoreData>("/store"),
      ]);
      setSetting(settingData);
      setForm((current) => ({
        ...current,
        pickupAddress: current.pickupAddress || storeData.address || storeData.name,
        packageDescription:
          current.packageDescription ||
          order.items.map((item) => `${item.name} × ${item.quantity}`).join("، "),
        contactPhone: current.contactPhone || storeData.phone || "",
        dropoffAddress: current.dropoffAddress || order.customerAddress || "",
        cityId: current.cityId || order.rahyabCityId || "",
      }));

      if (
        settingData.isEnabled &&
        settingData.hasApiKey &&
        settingData.hasSigningSecret
      ) {
        try {
          const cityList = await apiRequest<DeliveryCityData[]>(
            "/store/delivery/cities",
          );
          setCities(cityList);
        } catch (caught) {
          setError((caught as Error).message);
        }
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, [order.customerAddress, order.items, order.rahyabCityId]);

  useEffect(() => {
    void load();
  }, [load]);

  function update<K extends keyof ShipmentForm>(key: K, value: ShipmentForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function requestQuote() {
    if (!form.cityId) {
      setError("ابتدا شهر رهیاب را انتخاب کنید");
      return;
    }
    if (!form.pickup || !form.dropoff) {
      setError("موقعیت مبدأ و مقصد را روی نقشه انتخاب کنید");
      return;
    }
    setBusy("quote");
    setError("");
    setQuote(null);
    try {
      const result = await apiRequest<DeliveryQuoteData>("/store/delivery/quote", {
        method: "POST",
        body: JSON.stringify({
          cityId: form.cityId,
          vehicleType: form.vehicleType,
          pickupLat: form.pickup.lat,
          pickupLng: form.pickup.lng,
          dropoffLat: form.dropoff.lat,
          dropoffLng: form.dropoff.lng,
        }),
      });
      setQuote(result);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function submitShipment() {
    if (!form.cityId) {
      setError("ابتدا شهر رهیاب را انتخاب کنید");
      return;
    }
    if (!form.pickup || !form.dropoff) {
      setError("موقعیت مبدأ و مقصد را روی نقشه انتخاب کنید");
      return;
    }
    if (
      form.pickupAddress.trim().length < 5 ||
      form.dropoffAddress.trim().length < 5
    ) {
      setError("آدرس مبدأ و مقصد الزامی است");
      return;
    }
    setBusy("create");
    setError("");
    setNotice("");
    try {
      await apiRequest(`/store/orders/${order.id}/shipment`, {
        method: "POST",
        body: JSON.stringify({
          cityId: form.cityId,
          vehicleType: form.vehicleType,
          pickup: {
            address: form.pickupAddress.trim(),
            lat: form.pickup.lat,
            lng: form.pickup.lng,
            ...(form.contactPhone.trim()
              ? { contactPhone: form.contactPhone.trim() }
              : {}),
          },
          dropoff: {
            address: form.dropoffAddress.trim(),
            lat: form.dropoff.lat,
            lng: form.dropoff.lng,
            contactPhone: order.customerPhone,
          },
          packageDescription:
            form.packageDescription.trim() ||
            order.items.map((item) => item.name).join("، "),
          ...(form.packageWeightKg.trim()
            ? { packageWeightKg: Number(form.packageWeightKg) }
            : {}),
          paymentMethod: form.paymentMethod,
        }),
      });
      setNotice("سفارش ارسال در رهیاب ثبت شد.");
      onChanged();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function syncShipment() {
    setBusy("sync");
    setError("");
    try {
      await apiRequest(`/store/orders/${order.id}/shipment/sync`, {
        method: "POST",
      });
      setNotice("وضعیت ارسال به‌روزرسانی شد.");
      onChanged();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function cancelShipment() {
    setBusy("cancel");
    setError("");
    try {
      await apiRequest(`/store/orders/${order.id}/shipment/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "لغو توسط فروشگاه" }),
      });
      setNotice("ارسال رهیاب لغو شد.");
      onChanged();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy("");
    }
  }

  if (loading) {
    return (
      <Card className="flex justify-center p-6 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </Card>
    );
  }

  const statusBadge = order.deliveryStatus
    ? rahyabStatusMap[order.deliveryStatus] ?? {
        label: order.deliveryStatus,
        variant: "outline" as const,
      }
    : null;

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          <Truck className="size-4" />
          ارسال با رهیاب
        </h4>
        {statusBadge ? (
          <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        ) : null}
      </div>

      {error ? (
        <p className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {notice ? (
        <p className="mb-3 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      {ready && !order.rahyabOrderId ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="r-city">شهر رهیاب *</Label>
              <Select
                id="r-city"
                value={form.cityId}
                onChange={(event) => update("cityId", event.target.value)}
              >
                <option value="">انتخاب شهر</option>
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                    {city.province ? ` — ${city.province}` : ""}
                  </option>
                ))}
              </Select>
              {cities.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  شهر فعالی در حساب رهیاب شما یافت نشد.
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="r-vehicle">نوع وسیله *</Label>
              <Select
                id="r-vehicle"
                value={form.vehicleType}
                onChange={(event) =>
                  update("vehicleType", event.target.value as "MOTORCYCLE" | "VAN")
                }
              >
                <option value="MOTORCYCLE">موتور</option>
                <option value="VAN">وانت</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="r-payment">روش پرداخت کرایه</Label>
              <Select
                id="r-payment"
                value={form.paymentMethod}
                onChange={(event) =>
                  update(
                    "paymentMethod",
                    event.target.value as ShipmentForm["paymentMethod"],
                  )
                }
              >
                <option value="CASH">نقدی (پرداخت در محل)</option>
                <option value="ONLINE">آنلاین</option>
                <option value="BUSINESS_CREDIT">اعتبار کسب‌وکار</option>
              </Select>
              {form.paymentMethod === "BUSINESS_CREDIT" ? (
                <p className="mt-1 text-xs text-warning">
                  برای کسر از اعتبار، کیف پول کسب‌وکار شما در رهیاب باید از قبل
                  شارژ شده باشد؛ در غیر این صورت «نقدی» را انتخاب کنید.
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  پیش‌فرض «نقدی» است و کیف پول رهیاب را درگیر نمی‌کند.
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="r-weight">وزن بسته (کیلوگرم)</Label>
              <Input
                id="r-weight"
                dir="ltr"
                inputMode="decimal"
                value={form.packageWeightKg}
                onChange={(event) => update("packageWeightKg", event.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="r-contact">شماره تماس مبدأ (اختیاری)</Label>
              <Input
                id="r-contact"
                dir="ltr"
                inputMode="tel"
                value={form.contactPhone}
                onChange={(event) => update("contactPhone", event.target.value)}
                placeholder="09123456789"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="r-desc">توضیح بسته *</Label>
              <Textarea
                id="r-desc"
                value={form.packageDescription}
                onChange={(event) =>
                  update("packageDescription", event.target.value)
                }
                className="min-h-16"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="r-pickup-address">آدرس مبدأ (فروشگاه) *</Label>
              <Input
                id="r-pickup-address"
                value={form.pickupAddress}
                onChange={(event) => update("pickupAddress", event.target.value)}
              />
              <LocationPicker
                label="موقعیت مبدأ روی نقشه"
                value={form.pickup}
                onChange={(value) => update("pickup", value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="r-dropoff-address">آدرس مقصد (مشتری) *</Label>
              <Input
                id="r-dropoff-address"
                value={form.dropoffAddress}
                onChange={(event) => update("dropoffAddress", event.target.value)}
              />
              <LocationPicker
                label="موقعیت مقصد روی نقشه"
                value={form.dropoff}
                onChange={(value) => update("dropoff", value)}
              />
            </div>
          </div>

          {quote ? (
            <div className="rounded-xl bg-muted px-3 py-2 text-sm">
              هزینه تقریبی ارسال:{" "}
              <span className="font-bold">{formatToman(quote.price)}</span>
              {quote.distanceMeters
                ? ` · مسافت ${(quote.distanceMeters / 1000).toFixed(1)} کیلومتر`
                : ""}
            </div>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy !== ""}
              onClick={() => void requestQuote()}
            >
              {busy === "quote" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              استعلام هزینه
            </Button>
            <Button
              size="sm"
              disabled={busy !== ""}
              onClick={() => void submitShipment()}
            >
              {busy === "create" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              ثبت ارسال در رهیاب
            </Button>
          </div>
        </div>
      ) : null}
      {!ready ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-warning/10 px-3 py-3 text-sm text-warning">
          <AlertTriangle className="size-4" />
          <span>اتصال رهیاب برای فروشگاه شما فعال نیست.</span>
          <Link
            href="/store/delivery"
            className="font-medium text-brand hover:underline"
          >
            تنظیم اتصال رهیاب
          </Link>
        </div>
      ) : order.rahyabOrderId ? (
        <div className="space-y-3">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">کد رهگیری رهیاب</dt>
              <dd dir="ltr" className="font-medium">
                {order.rahyabTrackingCode ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">هزینه ارسال</dt>
              <dd className="font-medium">
                {order.deliveryFee != null ? formatToman(order.deliveryFee) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">وسیله</dt>
              <dd>
                {order.vehicleType
                  ? vehicleTypeMap[order.vehicleType] ?? order.vehicleType
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">شهر</dt>
              <dd>{order.rahyabCityName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">سفیر</dt>
              <dd>
                {order.courierName ?? "در انتظار تخصیص"}
                {order.courierPhone ? (
                  <span dir="ltr"> · {order.courierPhone}</span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">آخرین همگام‌سازی</dt>
              <dd>
                {order.deliveryLastSyncAt
                  ? new Date(order.deliveryLastSyncAt).toLocaleString("fa-IR")
                  : "—"}
              </dd>
            </div>
          </dl>

          {order.deliverySyncError ? (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {order.deliverySyncError}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={busy !== ""}
              onClick={() => void syncShipment()}
            >
              {busy === "sync" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              به‌روزرسانی وضعیت
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={
                busy !== "" ||
                order.status === "CANCELED" ||
                order.deliveryStatus === "DELIVERED" ||
                order.deliveryStatus === "PICKED_UP"
              }
              onClick={() => void cancelShipment()}
            >
              {busy === "cancel" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <XCircle className="size-4" />
              )}
              لغو ارسال
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
