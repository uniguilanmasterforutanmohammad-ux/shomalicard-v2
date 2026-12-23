"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef } from "react";
import type * as LeafletNamespace from "leaflet";
import { Crosshair, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export interface LatLng {
  lat: number;
  lng: number;
}

const DEFAULT_CENTER: LatLng = { lat: 37.2808, lng: 49.5832 }; // رشت

/**
 * Minimal OpenStreetMap picker used to capture the pickup/dropoff coordinates
 * that Rahyab requires. Leaflet is imported lazily so it never runs on the server.
 */
export function LocationPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: LatLng | null;
  onChange: (value: LatLng) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNamespace.Map | null>(null);
  const markerRef = useRef<LeafletNamespace.Marker | null>(null);
  const changeRef = useRef(onChange);

  useEffect(() => {
    changeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let disposed = false;
    const container = containerRef.current;
    if (!container) {
      return;
    }

    void (async () => {
      const L = (await import("leaflet")).default;
      if (disposed || !containerRef.current) {
        return;
      }
      const center = value ?? DEFAULT_CENTER;
      const map = L.map(container, {
        center: [center.lat, center.lng],
        zoom: value ? 15 : 12,
        scrollWheelZoom: false,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const marker = L.marker([center.lat, center.lng], {
        draggable: true,
      }).addTo(map);

      marker.on("dragend", () => {
        const position = marker.getLatLng();
        changeRef.current({
          lat: Number(position.lat.toFixed(6)),
          lng: Number(position.lng.toFixed(6)),
        });
      });
      map.on("click", (event: LeafletNamespace.LeafletMouseEvent) => {
        marker.setLatLng(event.latlng);
        changeRef.current({
          lat: Number(event.latlng.lat.toFixed(6)),
          lng: Number(event.latlng.lng.toFixed(6)),
        });
      });

      mapRef.current = map;
      markerRef.current = marker;
      setTimeout(() => map.invalidateSize(), 100);
    })();

    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Map is created once; position updates are handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !value) {
      return;
    }
    const current = marker.getLatLng();
    if (
      Math.abs(current.lat - value.lat) > 1e-6 ||
      Math.abs(current.lng - value.lng) > 1e-6
    ) {
      marker.setLatLng([value.lat, value.lng]);
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 14));
    }
  }, [value]);

  const useMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        changeRef.current({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        });
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  function updateManual(key: "lat" | "lng", raw: string) {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return;
    }
    onChange({ lat: value?.lat ?? DEFAULT_CENTER.lat, lng: value?.lng ?? DEFAULT_CENTER.lng, [key]: parsed } as LatLng);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>
          <MapPin className="inline size-3.5" /> {label}
        </Label>
        <Button size="sm" variant="ghost" type="button" onClick={useMyLocation}>
          <Crosshair className="size-4" />
          موقعیت من
        </Button>
      </div>
      <div
        ref={containerRef}
        className="h-52 w-full overflow-hidden rounded-xl border border-border"
      />
      <div className="flex gap-2">
        <Input
          dir="ltr"
          inputMode="decimal"
          value={value ? String(value.lat) : ""}
          placeholder="lat"
          onChange={(event) => updateManual("lat", event.target.value)}
        />
        <Input
          dir="ltr"
          inputMode="decimal"
          value={value ? String(value.lng) : ""}
          placeholder="lng"
          onChange={(event) => updateManual("lng", event.target.value)}
        />
      </div>
    </div>
  );
}
