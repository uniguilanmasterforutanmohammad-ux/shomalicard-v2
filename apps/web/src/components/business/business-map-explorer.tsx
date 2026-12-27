"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  List,
  Loader2,
  MapPin,
  MousePointerClick,
  Search,
  Store,
} from "lucide-react";
import {
  apiRequest,
  type CategoryData,
  type CityData,
  type MapBusinessData,
} from "@/lib/api";
import { fa } from "@/lib/utils";
import { NeshanMap, type MapMarker } from "../map/neshan-map";
import { Button } from "../ui/button";
import { Input, Select } from "../ui/input";
import { StarRating } from "../ui/star-rating";
import { BusinessMapDetails } from "./business-map-details";

export function BusinessMapExplorer({
  cities,
  categories,
}: {
  cities: CityData[];
  categories: CategoryData[];
}) {
  const [cityId, setCityId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const [terms, setTerms] = useState("");
  const [items, setItems] = useState<MapBusinessData[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const asideRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setTerms(search.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({ limit: "800" });
    if (cityId) {
      params.set("cityId", cityId);
    }
    if (categoryId) {
      params.set("categoryId", categoryId);
    }
    if (terms) {
      params.set("search", terms);
    }
    apiRequest<MapBusinessData[]>(`/businesses/map?${params.toString()}`)
      .then((data) => {
        if (!cancelled) {
          setItems(Array.isArray(data) ? data : []);
          setError("");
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
  }, [cityId, categoryId, terms]);

  const markers = useMemo<MapMarker[]>(
    () =>
      items
        .filter(
          (item) =>
            Number.isFinite(item.latitude) && Number.isFinite(item.longitude),
        )
        .map((item) => ({
          id: item.id,
          lat: item.latitude,
          lng: item.longitude,
          title: item.name,
          accent: (item.ratingAverage ?? 0) >= 4.5,
        })),
    [items],
  );

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const focus = useMemo(
    () =>
      selected ? { lat: selected.latitude, lng: selected.longitude } : null,
    [selected],
  );

  // Drop the selection when filters remove the selected business from results.
  useEffect(() => {
    if (selectedId && !items.some((item) => item.id === selectedId)) {
      setSelectedId(null);
    }
  }, [items, selectedId]);

  const handleMarkerClick = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  // On mobile the details sit below the map, so bring them into view once shown.
  useEffect(() => {
    if (!selectedId || typeof window === "undefined") {
      return;
    }
    if (!window.matchMedia("(max-width: 1023px)").matches) {
      return;
    }
    asideRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId]);

  const activeFilters = cityId || categoryId || terms;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="rounded-2xl border border-border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center gap-1.5 text-sm font-bold">
            <MapPin className="size-4 text-brand" />
            کسب‌وکارها روی نقشه
          </h1>
          <Link href="/businesses">
            <Button type="button" size="sm" variant="outline">
              <List className="size-4" />
              نمایش فهرستی
            </Button>
          </Link>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr]">
          <Select
            value={cityId}
            onChange={(event) => setCityId(event.target.value)}
            aria-label="شهر"
          >
            <option value="">همهٔ شهرها</option>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name}
              </option>
            ))}
          </Select>
          <Select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            aria-label="دسته‌بندی"
          >
            <option value="">همهٔ دسته‌بندی‌ها</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
            <Input
              className="ps-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="جست‌وجوی نام کسب‌وکار"
              aria-label="جست‌وجو"
            />
          </div>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {loading ? (
            <span className="flex items-center gap-1.5">
              <Loader2 className="size-3.5 animate-spin" />
              در حال بارگذاری…
            </span>
          ) : (
            <span>{fa(markers.length)} کسب‌وکار روی نقشه</span>
          )}
          {activeFilters && !loading ? (
            <button
              type="button"
              className="text-brand hover:underline"
              onClick={() => {
                setCityId("");
                setCategoryId("");
                setSearch("");
              }}
            >
              حذف فیلترها
            </button>
          ) : null}
          {error ? <span className="text-destructive">{error}</span> : null}
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-h-0 flex-col">
          <NeshanMap
            className="min-h-[22rem] w-full flex-1"
            markers={markers}
            activeMarkerId={selectedId}
            focus={focus}
            autoFit
            onMarkerClick={handleMarkerClick}
          >
            {!loading && !error && markers.length === 0 ? (
              <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl border border-border bg-background/95 px-3 py-2 text-center text-xs text-muted-foreground shadow">
                با این فیلترها کسب‌وکاری روی نقشه نیست؛ فیلترها را تغییر دهید.
              </div>
            ) : null}
          </NeshanMap>
        </div>

        <aside
          ref={asideRef}
          className="scroll-mt-20 flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card lg:scroll-mt-0"
        >
          {selected ? (
            <BusinessMapDetails
              business={selected}
              onClose={() => setSelectedId(null)}
              className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
            />
          ) : (
            <MapResultsList
              items={items}
              loading={loading}
              error={error}
              onSelect={setSelectedId}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

function MapResultsList({
  items,
  loading,
  error,
  onSelect,
}: {
  items: MapBusinessData[];
  loading: boolean;
  error: string;
  onSelect: (id: string) => void;
}) {
  if (loading && items.length === 0) {
    return (
      <div className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        در حال بارگذاری کسب‌وکارها…
      </div>
    );
  }
  if (error) {
    return <p className="p-4 text-xs text-destructive">{error}</p>;
  }
  if (items.length === 0) {
    return (
      <p className="p-4 text-xs text-muted-foreground">
        کسب‌وکاری با این فیلترها پیدا نشد.
      </p>
    );
  }
  return (
    <div className="flex min-h-0 flex-col lg:flex-1 lg:overflow-y-auto">
      <div className="flex items-center gap-1.5 border-b border-border px-4 py-3 text-xs text-muted-foreground">
        <MousePointerClick className="size-3.5 shrink-0" />
        برای دیدن جزئیات، روی نشانگر نقشه یا هر کسب‌وکار کلیک کنید.
      </div>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item.id)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-start transition-colors hover:bg-muted"
            >
              <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground">
                {item.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.logoUrl}
                    alt={item.name}
                    className="size-full object-cover"
                  />
                ) : (
                  <Store className="size-5" strokeWidth={1.6} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {item.name}
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  {item.category?.name ? (
                    <span className="truncate">{item.category.name}</span>
                  ) : null}
                  {item.city?.name ? (
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <MapPin className="size-3" strokeWidth={1.75} />
                      {item.city.name}
                    </span>
                  ) : null}
                </span>
              </span>
              {item.reviewCount ? (
                <StarRating
                  value={item.ratingAverage ?? 0}
                  className="shrink-0"
                />
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
