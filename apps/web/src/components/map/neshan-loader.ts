import type { Map as LeafletMap, MapOptions } from "leaflet";

// Neshan Leaflet SDK (a Leaflet 1.9.4 fork). Loaded lazily from the CDN only
// when a map is actually rendered, so pages without a map pay nothing.
const SDK_CSS =
  "https://static.neshan.org/sdk/leaflet/v1.9.4/neshan-sdk/v1.0.8/index.css";
const SDK_JS =
  "https://static.neshan.org/sdk/leaflet/v1.9.4/neshan-sdk/v1.0.8/index.js";

/** Raster map styles published by Neshan. */
export type NeshanMapType = "dreamy" | "standard-night";

export interface NeshanMapOptions extends MapOptions {
  key: string;
  maptype?: NeshanMapType;
}

/** The Neshan map instance adds `setMapType` on top of the Leaflet map. */
export interface NeshanMapInstance extends LeafletMap {
  setMapType(type: NeshanMapType): void;
}

/** The global `L` object exposed by the Neshan SDK. */
export type NeshanApi = Omit<typeof import("leaflet"), "Map"> & {
  Map: new (
    target: string | HTMLElement,
    options: NeshanMapOptions,
  ) => NeshanMapInstance;
};

declare global {
  interface Window {
    L?: NeshanApi;
  }
}

let loader: Promise<NeshanApi> | null = null;

export function neshanMapKey(): string {
  return (process.env.NEXT_PUBLIC_NESHAN_MAP_KEY ?? "").trim();
}

export function isNeshanConfigured(): boolean {
  return neshanMapKey().length > 0;
}

/** Light "dreamy" style in light mode, "standard-night" in dark mode. */
export function preferredMapType(): NeshanMapType {
  if (typeof document === "undefined") {
    return "dreamy";
  }
  return document.documentElement.classList.contains("dark")
    ? "standard-night"
    : "dreamy";
}

function ensureStylesheet(): void {
  if (document.querySelector('link[data-neshan-sdk="css"]')) {
    return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = SDK_CSS;
  link.dataset.neshanSdk = "css";
  document.head.appendChild(link);
}

export function loadNeshan(): Promise<NeshanApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("نقشه فقط در مرورگر بارگذاری می‌شود"));
  }
  if (window.L?.Map) {
    return Promise.resolve(window.L);
  }
  if (loader) {
    return loader;
  }

  loader = new Promise<NeshanApi>((resolve, reject) => {
    ensureStylesheet();
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-neshan-sdk="js"]',
    );
    const script = existing ?? document.createElement("script");
    const onReady = () => {
      if (window.L?.Map) {
        resolve(window.L);
      } else {
        reject(new Error("بارگذاری نقشهٔ نشان ناموفق بود"));
      }
    };
    const onError = () => reject(new Error("بارگذاری نقشهٔ نشان ناموفق بود"));
    script.addEventListener("load", onReady);
    script.addEventListener("error", onError);
    if (!existing) {
      script.src = SDK_JS;
      script.async = true;
      script.dataset.neshanSdk = "js";
      document.head.appendChild(script);
    }
  }).catch((error: unknown) => {
    loader = null;
    throw error;
  });

  return loader;
}
