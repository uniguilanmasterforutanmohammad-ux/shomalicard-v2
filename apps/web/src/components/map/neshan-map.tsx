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
  activeMarkerId = null,
  focus = null,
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
  /** Highlights one marker (larger pin) without making it draggable. */
  activeMarkerId?: string | null;
  /** Pans the map to this point whenever it changes. */
  focus?: MapPoint | null;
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
  const markerRefs = useRef<Map<string, Marker>>(new Map());
  const markerAccentRef = useRef<Map<string, boolean>>(new Map());
  const activeMarkerRef = useRef<string | null>(null);
  const pickRef = useRef(onPick);
  const markerClickRef = useRef(onMarkerClick);
  const centerRef = useRef(center);
  const zoomRef = useRef(zoom);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const configured = isNeshanConfigured();
  const centerLat = center?.[0] ?? null;
  const centerLng = center?.[1] ?? null;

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
    const markerMap = markerRefs.current;
    const accentMap = markerAccentRef.current;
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
      markerMap.clear();
      accentMap.clear();
      activeMarkerRef.current = null;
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
    markerRefs.current.clear();
    markerAccentRef.current.clear();
    for (const item of markers) {
      const active = activeMarkerRef.current === item.id;
      const size = active ? 26 : 20;
      const marker = api.marker([item.lat, item.lng], {
        icon: api.divIcon({
          className: "sc-map-pin",
          html: pinHtml(Boolean(item.accent) || active, active),
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        }),
        title: item.title,
        zIndexOffset: active ? 1000 : 0,
      });
      if (item.title) {
        marker.bindTooltip(item.title, {
          direction: "top",
          offset: [0, -12],
        });
      }
      marker.on("click", () => markerClickRef.current?.(item.id));
      layer.addLayer(marker);
      markerRefs.current.set(item.id, marker);
      markerAccentRef.current.set(item.id, Boolean(item.accent));
    }
  }, [markers, ready]);

  // Update only the affected pins when the active marker changes, so selecting a
  // business on a map with many markers stays snappy.
  useEffect(() => {
    const api = apiRef.current;
    if (!ready || !api) {
      return;
    }
    const previous = activeMarkerRef.current;
    const next = activeMarkerId ?? null;
    activeMarkerRef.current = next;
    for (const id of new Set([previous, next].filter(Boolean) as string[])) {
      const marker = markerRefs.current.get(id);
      if (!marker) {
        continue;
      }
      const active = id === next;
      const accent = markerAccentRef.current.get(id) ?? false;
      const size = active ? 26 : 20;
      marker.setIcon(
        api.divIcon({
          className: "sc-map-pin",
          html: pinHtml(accent || active, active),
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        }),
      );
      marker.setZIndexOffset(active ? 1000 : 0);
    }
  }, [activeMarkerId, ready]);

  // Re-center when the requested center changes (e.g. the wizard's selected city
  // resolves after the map has mounted). Keyed on the coordinates, not the array
  // identity, so unrelated re-renders don't yank the map back.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || centerLat === null || centerLng === null) {
      return;
    }
    map.setView([centerLat, centerLng], map.getZoom());
  }, [centerLat, centerLng, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) {
      return;
    }
    map.setView([focus.lat, focus.lng], Math.max(map.getZoom(), 14));
  }, [focus, ready]);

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
