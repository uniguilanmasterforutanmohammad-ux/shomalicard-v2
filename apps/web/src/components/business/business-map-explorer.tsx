"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { List, Loader2, MapPin, Search } from "lucide-react";
import {
  apiRequest,
  type CategoryData,
  type CityData,
  type MapBusinessData,
} from "@/lib/api";
import { businessPath } from "@/lib/seo";
import { fa } from "@/lib/utils";
import { NeshanMap, type MapMarker } from "../map/neshan-map";
import { Button } from "../ui/button";
import { Input, Select } from "../ui/input";

export function BusinessMapExplorer({
  cities,
  categories,
}: {
  cities: CityData[];
  categories: CategoryData[];
}) {
  const router = useRouter();
  const [cityId, setCityId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const [terms, setTerms] = useState("");
  const [items, setItems] = useState<MapBusinessData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const handleMarkerClick = useCallback(
    (id: string) => {
      const item = items.find((entry) => entry.id === id);
      if (item) {
        router.push(businessPath(item));
      }
    },
    [items, router],
  );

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

      <NeshanMap
        className="min-h-[22rem] w-full flex-1"
        markers={markers}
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
  );
}
