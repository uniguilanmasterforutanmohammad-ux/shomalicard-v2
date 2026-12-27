"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Loader2, MapPin, X } from "lucide-react";
import { apiRequest, type ReverseGeocodeData } from "@/lib/api";
import { cn, fa } from "@/lib/utils";
import { Button } from "../ui/button";
import { Input, Label } from "../ui/input";
import { NeshanMap, type MapPoint } from "./neshan-map";
import { isNeshanConfigured } from "./neshan-loader";

type Point = { lat: number | null; lng: number | null };

const GEO_PERMISSION_DENIED = 1;
const GEO_POSITION_UNAVAILABLE = 2;
const GEO_TIMEOUT = 3;

function geolocationErrorMessage(code: number): string {
  switch (code) {
    case GEO_PERMISSION_DENIED:
      return "اجازهٔ دسترسی به موقعیت مکانی داده نشد؛ از تنظیمات مرورگر (آیکون کنار آدرس سایت) دسترسی موقعیت را فعال کنید یا مختصات را دستی وارد کنید.";
    case GEO_POSITION_UNAVAILABLE:
      return "موقعیت مکانی در دسترس نیست؛ اتصال اینترنت یا GPS دستگاه را بررسی کنید یا مختصات را دستی وارد کنید.";
    case GEO_TIMEOUT:
      return "زمان دریافت موقعیت مکانی به پایان رسید؛ دوباره تلاش کنید یا مختصات را دستی وارد کنید.";
    default:
      return "دسترسی به موقعیت مکانی ممکن نشد؛ مختصات را دستی وارد کنید.";
  }
}

function toNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export function LocationPicker({
  value,
  onChange,
  onReverse,
  center,
  className,
}: {
  value: Point;
  onChange: (point: Point) => void;
  /** Called with the reverse-geocoded address once coordinates settle. */
  onReverse?: (result: ReverseGeocodeData, point: MapPoint) => void;
  /** Map center used while no point is picked yet (e.g. the selected city). */
  center?: MapPoint | null;
  className?: string;
}) {
  const [geoBusy, setGeoBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [address, setAddress] = useState("");
  const [reverseError, setReverseError] = useState("");
  const [resolving, setResolving] = useState(false);
  const onReverseRef = useRef(onReverse);
  // Only replace the parent address when the change came from a deliberate
  // user action (map click/drag, "my location", or manual coordinates) — not
  // when an existing business loads with saved coordinates.
  const userPickedRef = useRef(false);
  const { lat, lng } = value;

  useEffect(() => {
    onReverseRef.current = onReverse;
  }, [onReverse]);

  useEffect(() => {
    if (lat === null || lng === null) {
      setAddress("");
      setReverseError("");
      setResolving(false);
      return;
    }
    let cancelled = false;
    setResolving(true);
    setReverseError("");
    const timer = window.setTimeout(async () => {
      try {
        const result = await apiRequest<ReverseGeocodeData>(
          `/geo/reverse?lat=${lat}&lng=${lng}`,
        );
        if (cancelled) {
          return;
        }
        setAddress(result.address ?? "");
        if (userPickedRef.current) {
          userPickedRef.current = false;
          onReverseRef.current?.(result, { lat, lng });
        }
      } catch {
        if (!cancelled) {
          setAddress("");
          setReverseError(
            "دریافت آدرس از روی موقعیت ممکن نشد؛ آدرس را دستی وارد کنید.",
          );
        }
      } finally {
        if (!cancelled) {
          setResolving(false);
          userPickedRef.current = false;
        }
      }
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lat, lng]);

  const selected = useMemo<MapPoint | null>(
    () => (lat !== null && lng !== null ? { lat, lng } : null),
    [lat, lng],
  );

  function useMyLocation() {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setNotice(
        "موقعیت‌یابی فقط روی اتصال امن (HTTPS) فعال است؛ مختصات را دستی وارد کنید.",
      );
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setNotice("مرورگر شما از موقعیت‌یابی پشتیبانی نمی‌کند؛ مختصات را دستی وارد کنید.");
      return;
    }
    setGeoBusy(true);
    setNotice("");
    const applyPosition = (position: GeolocationPosition) => {
      userPickedRef.current = true;
      onChange({
        lat: Number(position.coords.latitude.toFixed(6)),
        lng: Number(position.coords.longitude.toFixed(6)),
      });
      setGeoBusy(false);
    };
    const handleError = (error: GeolocationPositionError) => {
      if (error.code === GEO_PERMISSION_DENIED) {
        setGeoBusy(false);
        setNotice(geolocationErrorMessage(error.code));
        return;
      }
      // دسکتاپ‌ها اغلب GPS دقیق ندارند؛ یک بار با دقت پایین‌تر دوباره تلاش می‌کنیم.
      navigator.geolocation.getCurrentPosition(
        applyPosition,
        (secondError) => {
          setGeoBusy(false);
          setNotice(geolocationErrorMessage(secondError.code));
        },
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
      );
    };
    navigator.geolocation.getCurrentPosition(applyPosition, handleError, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 30000,
    });
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label htmlFor="map-lat" className="mb-0">
            موقعیت مکانی روی نقشه
          </Label>
          {selected ? (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
              {fa(selected.lat.toFixed(4))}، {fa(selected.lng.toFixed(4))}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={useMyLocation}
            disabled={geoBusy}
          >
            {geoBusy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Crosshair className="size-4" />
            )}
            موقعیت من
          </Button>
          {selected ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onChange({ lat: null, lng: null })}
            >
              <X className="size-4" />
              پاک کردن
            </Button>
          ) : null}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        روی نقشه کلیک کنید یا نشانگر را بکشید تا موقعیت دقیق کسب‌وکار ثبت شود.
        {isNeshanConfigured()
          ? " آدرس به‌صورت خودکار از روی موقعیت جایگزین می‌شود."
          : ""}
      </p>

      <NeshanMap
        className="h-64 w-full"
        selected={selected}
        center={center ? [center.lat, center.lng] : undefined}
        onPick={(nextLat, nextLng) => {
          userPickedRef.current = true;
          setNotice("");
          onChange({
            lat: Number(nextLat.toFixed(6)),
            lng: Number(nextLng.toFixed(6)),
          });
        }}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="map-lat">عرض جغرافیایی (Latitude)</Label>
          <Input
            id="map-lat"
            dir="ltr"
            inputMode="decimal"
            value={lat ?? ""}
            onChange={(event) => {
              userPickedRef.current = true;
              onChange({ lat: toNumber(event.target.value), lng });
            }}
            placeholder="37.280800"
          />
        </div>
        <div>
          <Label htmlFor="map-lng">طول جغرافیایی (Longitude)</Label>
          <Input
            id="map-lng"
            dir="ltr"
            inputMode="decimal"
            value={lng ?? ""}
            onChange={(event) => {
              userPickedRef.current = true;
              onChange({ lat, lng: toNumber(event.target.value) });
            }}
            placeholder="49.583200"
          />
        </div>
      </div>

      {resolving ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          در حال یافتن آدرس از روی موقعیت…
        </p>
      ) : address ? (
        <p className="flex items-start gap-1.5 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          <MapPin className="mt-0.5 size-3.5 shrink-0" />
          <span>{address}</span>
        </p>
      ) : reverseError ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {reverseError}
        </p>
      ) : null}

      {notice ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
