"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, MousePointerClick, X } from "lucide-react";
import {
  apiRequest,
  type BusinessDetailData,
  type CategoryData,
  type CityData,
  type MapBusinessData,
} from "@/lib/api";
import { fa } from "@/lib/utils";
import { NeshanMap, type MapMarker } from "../map/neshan-map";
import { Skeleton } from "../ui/skeleton";
import { BusinessProfileCard } from "./business-profile-card";
import { BusinessSearchBar } from "./business-search-bar";

const MAP_LIMIT = 800;

interface MapFilters {
  search: string;
  city: string;
  category: string;
}

export interface BusinessMapExplorerProps {
  cities: CityData[];
  categories: CategoryData[];
  initialItems: MapBusinessData[];
  initialSearch?: string;
  initialCity?: string;
  initialCategory?: string;
}

function businessKey(business: MapBusinessData): string {
  return business.publicCode ?? business.slug;
}

function buildQueryString(filters: MapFilters): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.city) params.set("city", filters.city);
  if (filters.category) params.set("category", filters.category);
  return params.toString();
}

function DetailSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <Skeleton className="h-36 rounded-none sm:h-48" />
      <div className="space-y-3 p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-16" />
      </div>
    </div>
  );
}

function DetailPlaceholder() {
  return (
    <div className="flex h-full min-h-72 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
      <MousePointerClick className="size-6" strokeWidth={1.75} />
      برای مشاهده جزئیات، یک مکان را روی نقشه انتخاب کنید.
    </div>
  );
}

export function BusinessMapExplorer({
  cities,
  categories,
  initialItems,
  initialSearch = "",
  initialCity = "",
  initialCategory = "",
}: BusinessMapExplorerProps) {
  const [search, setSearch] = useState(initialSearch);
  const [city, setCity] = useState(initialCity);
  const [category, setCategory] = useState(initialCategory);
  const [items, setItems] = useState<MapBusinessData[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [detail, setDetail] = useState<BusinessDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const detailCache = useRef(new Map<string, BusinessDetailData>());
  const requestIdRef = useRef(0);

  useEffect(() => {
    setSearch(initialSearch);
    setCity(initialCity);
    setCategory(initialCategory);
    setItems(initialItems);
    setSelectedCode(null);
  }, [initialSearch, initialCity, initialCategory, initialItems]);

  // Drop the selection when a filter removes the selected business from the map.
  useEffect(() => {
    if (
      selectedCode &&
      !items.some((item) => businessKey(item) === selectedCode)
    ) {
      setSelectedCode(null);
      setModalOpen(false);
    }
  }, [items, selectedCode]);

  useEffect(() => {
    if (!selectedCode) {
      setDetail(null);
      return;
    }
    const cached = detailCache.current.get(selectedCode);
    if (cached) {
      setDetail(cached);
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetail(null);
    setDetailLoading(true);
    apiRequest<BusinessDetailData>(
      `/businesses/${selectedCode}?view=business`,
    )
      .then((data) => {
        if (cancelled) return;
        detailCache.current.set(selectedCode, data);
        setDetail(data);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCode]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModalOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [modalOpen]);

  const markers = useMemo<MapMarker[]>(
    () =>
      items
        .filter(
          (item) =>
            Number.isFinite(item.latitude) && Number.isFinite(item.longitude),
        )
        .map((item) => ({
          id: businessKey(item),
          lat: item.latitude,
          lng: item.longitude,
          title: item.name,
          accent: (item.ratingAverage ?? 0) >= 4.5,
        })),
    [items],
  );

  const selected = useMemo(
    () => items.find((item) => businessKey(item) === selectedCode) ?? null,
    [items, selectedCode],
  );

  const focus = useMemo(
    () =>
      selected ? { lat: selected.latitude, lng: selected.longitude } : null,
    [selected],
  );

  const handleMarkerClick = useCallback((id: string) => {
    setSelectedCode(id);
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 767px)").matches
    ) {
      setModalOpen(true);
    }
  }, []);

  function applyFilters(next: MapFilters) {
    setSearch(next.search);
    setCity(next.city);
    setCategory(next.category);
    setSelectedCode(null);
    setModalOpen(false);
    setItems([]);
    setError("");
    setLoading(true);
    const requestId = ++requestIdRef.current;
    const params = new URLSearchParams({ limit: String(MAP_LIMIT) });
    const cityId = cities.find((item) => item.slug === next.city)?.id;
    const categoryId = categories.find(
      (item) => item.slug === next.category,
    )?.id;
    if (cityId) params.set("cityId", cityId);
    if (categoryId) params.set("categoryId", categoryId);
    if (next.search.trim()) params.set("search", next.search.trim());
    apiRequest<MapBusinessData[]>(`/businesses/map?${params.toString()}`)
      .then((data) => {
        if (requestId !== requestIdRef.current) return;
        setItems(Array.isArray(data) ? data : []);
        setError("");
      })
      .catch((caught: unknown) => {
        if (requestId !== requestIdRef.current) return;
        setItems([]);
        setError(
          caught instanceof Error
            ? caught.message
            : "خطایی رخ داد، دوباره تلاش کنید",
        );
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
    try {
      const queryString = buildQueryString(next);
      window.history.replaceState(
        null,
        "",
        queryString ? `/businesses/map?${queryString}` : "/businesses/map",
      );
    } catch {
      // Ignore history failures.
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters({ search, city, category });
  }

  function handleReset() {
    applyFilters({ search: "", city: "", category: "" });
  }

  const hasFilters = Boolean(search.trim() || city || category);

  const detailContent = detailLoading ? (
    <DetailSkeleton />
  ) : detail ? (
    <BusinessProfileCard business={detail} />
  ) : (
    <DetailPlaceholder />
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <BusinessSearchBar
        cities={cities}
        categories={categories}
        search={search}
        city={city}
        category={category}
        onSearchChange={setSearch}
        onCityChange={setCity}
        onCategoryChange={setCategory}
        onSubmit={handleSubmit}
        pending={loading}
      />

      <div className="mt-3 grid min-h-0 flex-1 grid-rows-1 gap-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <section
          aria-label="نقشه کسب‌وکارها"
          className="flex min-h-0 min-w-0 flex-col"
        >
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 pb-2 text-xs text-muted-foreground">
            {loading ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" />
                در حال بارگذاری…
              </span>
            ) : (
              <span>{fa(markers.length)} کسب‌وکار روی نقشه</span>
            )}
            {hasFilters && !loading ? (
              <button
                type="button"
                onClick={handleReset}
                className="ms-auto text-xs font-medium text-brand hover:underline"
              >
                پاک کردن فیلترها
              </button>
            ) : null}
          </div>

          <NeshanMap
            className="min-h-[22rem] w-full flex-1"
            markers={markers}
            activeMarkerId={selectedCode}
            focus={focus}
            autoFit
            onMarkerClick={handleMarkerClick}
          >
            {!loading && !error && markers.length === 0 ? (
              <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl border border-border bg-background/95 px-3 py-2 text-center text-xs text-muted-foreground shadow">
                کسب‌وکاری با این فیلترها روی نقشه نیست؛ فیلترها را تغییر دهید.
              </div>
            ) : null}
            {error ? (
              <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl border border-destructive/40 bg-background/95 px-3 py-2 text-center text-xs text-destructive shadow">
                {error}
              </div>
            ) : null}
          </NeshanMap>
        </section>

        <section
          aria-label="جزئیات کسب‌وکار"
          className="hidden min-h-0 min-w-0 md:block"
        >
          <div className="h-full overflow-y-auto pe-1">{detailContent}</div>
        </section>
      </div>

      {modalOpen && selectedCode ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:hidden sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="جزئیات کسب‌وکار"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModalOpen(false);
            }
          }}
        >
          <div className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-card shadow-xl sm:max-w-lg sm:rounded-3xl sm:border">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-4 py-3">
              <h2 className="text-sm font-semibold">جزئیات کسب‌وکار</h2>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setModalOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="p-4">{detailContent}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
