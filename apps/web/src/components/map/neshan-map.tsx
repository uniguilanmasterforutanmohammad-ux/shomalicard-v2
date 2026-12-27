"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LayerGroup, Marker } from "leaflet";
import { Loader2, MapPinOff } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  isNeshanConfigured,
  loadNeshan,
  neshanMapKey,
  preferredMapType,
  type NeshanApi,
  type NeshanMapInstance,
} from "./neshan-loader";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title?: string;
  accent?: boolean;
}

export interface MapPoint {
  lat: number;
  lng: number;
}

// Default view: Rasht, the heart of the "شمال" the platform is named after.
const DEFAULT_CENTER: [number, number] = [37.2808, 49.5832];

function pinHtml(accent: boolean, large = false): string {
  const box = large ? 26 : 20;
  const dot = large ? 9 : 7;
  const color = accent ? "var(--brand)" : "#334155";
  return [
    `<span style="display:flex;align-items:center;justify-content:center;`,
    `width:${box}px;height:${box}px;border-radius:9999px;background:${color};`,
    `border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)">`,
    `<span style="width:${dot}px;height:${dot}px;border-radius:9999px;background:#fff"></span>`,
    `</span>`,
  ].join("");
}

export function NeshanMap({
  center,
  zoom = 13,
  markers = [],
  selected = null,
  onPick,
  onMarkerClick,
  autoFit = false,
  className,
  children,
}: {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  selected?: MapPoint | null;
  onPick?: (lat: number, lng: number) => void;
  onMarkerClick?: (id: string) => void;
  autoFit?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<NeshanMapInstance | null>(null);
  const apiRef = useRef<NeshanApi | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const selectedRef = useRef<Marker | null>(null);
  const pickRef = useRef(onPick);
  const markerClickRef = useRef(onMarkerClick);
  const centerRef = useRef(center);
  const zoomRef = useRef(zoom);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const configured = isNeshanConfigured();

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    markerClickRef.current = onMarkerClick;
  }, [onMarkerClick]);

  useEffect(() => {
    centerRef.current = center;
    zoomRef.current = zoom;
  }, [center, zoom]);

  useEffect(() => {
    if (!configured) {
      return;
    }
    const element = containerRef.current;
    if (!element) {
      return;
    }
    let disposed = false;
    let map: NeshanMapInstance | null = null;

    void (async () => {
      try {
        const api = await loadNeshan();
        if (disposed || !containerRef.current) {
          return;
        }
        apiRef.current = api;
        map = new api.Map(containerRef.current, {
          key: neshanMapKey(),
          maptype: preferredMapType(),
          center: centerRef.current ?? DEFAULT_CENTER,
          zoom: zoomRef.current,
        });
        mapRef.current = map;
        layerRef.current = api.layerGroup().addTo(map);
        map.on("click", (event) => {
          pickRef.current?.(event.latlng.lat, event.latlng.lng);
        });
        setReady(true);
      } catch {
        if (!disposed) {
          setFailed(true);
        }
      }
    })();

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => mapRef.current?.invalidateSize());
    observer?.observe(element);

    return () => {
      disposed = true;
      observer?.disconnect();
      map?.remove();
      mapRef.current = null;
      apiRef.current = null;
      layerRef.current = null;
      selectedRef.current = null;
      setReady(false);
    };
  }, [configured]);

  useEffect(() => {
    if (!ready) {
      return;
    }
    const apply = () => {
      const map = mapRef.current;
      if (map && typeof map.setMapType === "function") {
        map.setMapType(preferredMapType());
      }
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    const api = apiRef.current;
    const layer = layerRef.current;
    if (!ready || !api || !layer) {
      return;
    }
    layer.clearLayers();
    for (const item of markers) {
      const marker = api.marker([item.lat, item.lng], {
        icon: api.divIcon({
          className: "sc-map-pin",
          html: pinHtml(Boolean(item.accent)),
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
        title: item.title,
      });
      if (item.title) {
        marker.bindTooltip(item.title, {
          direction: "top",
          offset: [0, -12],
        });
      }
      marker.on("click", () => markerClickRef.current?.(item.id));
      layer.addLayer(marker);
    }
  }, [markers, ready]);

  useEffect(() => {
    const api = apiRef.current;
    const map = mapRef.current;
    if (!ready || !api || !map) {
      return;
    }
    selectedRef.current?.remove();
    selectedRef.current = null;
    if (!selected) {
      return;
    }
    const marker = api.marker([selected.lat, selected.lng], {
      icon: api.divIcon({
        className: "sc-map-pin",
        html: pinHtml(true, true),
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      }),
      draggable: true,
    });
    marker.on("dragend", () => {
      const point = marker.getLatLng();
      pickRef.current?.(point.lat, point.lng);
    });
    marker.addTo(map);
    selectedRef.current = marker;
    map.setView([selected.lat, selected.lng], map.getZoom());
  }, [selected, ready]);

  useEffect(() => {
    const api = apiRef.current;
    const map = mapRef.current;
    if (!ready || !api || !map || !autoFit || markers.length === 0) {
      return;
    }
    const bounds = api.latLngBounds(
      markers.map((item) => [item.lat, item.lng] as [number, number]),
    );
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }, [markers, autoFit, ready]);

  if (!configured) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center",
          className,
        )}
      >
        <MapPinOff className="size-6 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">
          سرویس نقشهٔ نشان تنظیم نشده است؛ مختصات را دستی وارد کنید.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-muted/30",
        className,
      )}
    >
      <div ref={containerRef} className="h-full min-h-56 w-full" />
      {!ready && !failed ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : null}
      {failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/85 p-4 text-center">
          <MapPinOff className="size-6 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">
            بارگذاری نقشه ممکن نشد. اتصال اینترنت یا کلید نشان را بررسی کنید.
          </p>
        </div>
      ) : null}
      {children}
    </div>
  );
}
