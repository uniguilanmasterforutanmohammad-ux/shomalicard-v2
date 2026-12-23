"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  CheckCircle2,
  Crown,
  Flag,
  Heart,
  MapPin,
  Megaphone,
  MousePointerClick,
  Sparkles,
  Store,
  TrendingUp,
  X,
} from "lucide-react";
import { BoostIcon } from "./boost-icon";
import { BannerAdCard } from "./banner-ad-card";
import { BusinessCardVisual } from "./business-card-visual";
import { BusinessProfileCard } from "./business-profile-card";
import { BusinessSearchBar } from "./business-search-bar";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StarRating } from "@/components/ui/star-rating";
import { ApiError, apiRequest } from "@/lib/api";
import type {
  BusinessCardData,
  BusinessDetailData,
  CategoryData,
  CityData,
  HouseAdData,
  Paginated,
} from "@/lib/api";
import { cn, fa } from "@/lib/utils";

export type BusinessDirectoryMode = "business" | "card";
export type BusinessSort = "newest" | "popular" | "reviews" | "alphabet";

const PAGE_SIZE = 10;

const SORT_OPTIONS: { value: BusinessSort; label: string }[] = [
  { value: "newest", label: "جدیدترین" },
  { value: "popular", label: "محبوب‌ترین" },
  { value: "reviews", label: "نظرات" },
  { value: "alphabet", label: "الفبا" },
];

const REPORT_REASONS = [
  "اطلاعات نادرست",
  "محتوای نامناسب",
  "کسب‌وکار تکراری",
  "کلاهبرداری یا تخلف",
  "سایر",
];

type InteractionAction = "save" | "like" | "report";

interface Filters {
  search: string;
  city: string;
  category: string;
}

interface SavedDirectoryState extends Filters {
  sort: BusinessSort;
  selectedCode: string | null;
  loadedCount: number;
  scrollTop: number;
  savedAt: number;
}

export interface BusinessDirectoryProps {
  mode: BusinessDirectoryMode;
  basePath: string;
  initialItems: BusinessCardData[];
  initialTotal: number;
  categories: CategoryData[];
  cities: CityData[];
  initialSearch?: string;
  initialCity?: string;
  initialCategory?: string;
  initialSort?: string;
  initialTopAds?: BusinessCardData[];
  initialHasMore?: boolean;
}

function normalizeSort(value?: string): BusinessSort {
  return SORT_OPTIONS.some((option) => option.value === value)
    ? (value as BusinessSort)
    : "newest";
}

function businessKey(business: BusinessCardData): string {
  return business.publicCode ?? business.slug;
}

function buildQueryString(filters: Filters, sort: BusinessSort): string {
  const params = new URLSearchParams();
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.city) params.set("city", filters.city);
  if (filters.category) params.set("category", filters.category);
  if (sort !== "newest") params.set("sort", sort);
  return params.toString();
}

async function fetchBusinessesPage(
  page: number,
  filters: Filters,
  sort: BusinessSort,
): Promise<Paginated<BusinessCardData>> {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(PAGE_SIZE),
    sort,
  });
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.city) params.set("city", filters.city);
  if (filters.category) params.set("category", filters.category);
  return apiRequest<Paginated<BusinessCardData>>(
    `/businesses?${params.toString()}`,
  );
}

function IconActionButton({
  label,
  active,
  activeClassName,
  pending,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  activeClassName?: string;
  pending?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={pending}
      onClick={onClick}
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        active && activeClassName,
      )}
    >
      {pending ? <Skeleton className="size-4 rounded-md" /> : children}
    </button>
  );
}

function DirectoryListItem({
  business,
  active,
  tall = false,
  pendingAction,
  onSelect,
  onToggleSave,
  onToggleLike,
  onReport,
}: {
  business: BusinessCardData;
  active: boolean;
  tall?: boolean;
  pendingAction: InteractionAction | null;
  onSelect: (business: BusinessCardData) => void;
  onToggleSave: (business: BusinessCardData) => void;
  onToggleLike: (business: BusinessCardData) => void;
  onReport: (business: BusinessCardData) => void;
}) {
  const code = businessKey(business);
  const isAd = Boolean(business.adPlacement);
  return (
    <article
      data-code={code}
      className={cn(
        "flex flex-col rounded-2xl border transition-colors",
        tall && "min-h-[240px]",
        active
          ? "border-brand bg-accent/60"
          : business.adPlacement === "top"
            ? "border-brand/50 bg-brand/5 hover:border-brand"
            : business.adPlacement === "in-list"
              ? "border-brand/35 bg-accent/40 hover:border-brand/70"
          : "border-border bg-card hover:border-brand/50 hover:bg-muted/50",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(business)}
        aria-current={active ? "true" : undefined}
        className={cn(
          "flex w-full gap-3 rounded-2xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          tall ? "flex-1 items-start p-4" : "items-center p-3",
        )}
      >
        <span className="flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-accent text-accent-foreground">
          {business.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.logoUrl}
              alt={business.name}
              className="size-full object-cover"
            />
          ) : (
            <Store className="size-12" strokeWidth={1.75} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            <span className="truncate text-sm font-semibold">
              {business.name}
            </span>
            {isAd ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand">
                <BoostIcon
                  slug={
                    business.boost?.slug ??
                    (business.adPlacement === "top" ? "top-ad" : "in-list-ad")
                  }
                  className="size-3"
                />
                تبلیغات
              </span>
            ) : null}
            {business.licenseVerifiedAt ? (
              <BadgeCheck
                className="size-4 shrink-0 text-brand"
                strokeWidth={1.75}
              />
            ) : null}
            {business.boost ? (
              <span
                title={business.boost.label}
                aria-label={business.boost.label}
                className="inline-flex shrink-0 items-center text-success"
              >
                <BoostIcon
                  slug={business.boost.slug}
                  className="size-4"
                />
              </span>
            ) : null}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {business.category?.name ?? "بدون دسته‌بندی"}
          </span>
          <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
            <MapPin className="size-3" strokeWidth={1.75} />
            {business.city?.name || "بدون شهر"}
          </span>
          {business.reviewCount ? (
            <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <StarRating value={business.ratingAverage ?? 0} />
              <span>{fa(business.reviewCount)} نظر</span>
            </span>
          ) : null}
          {tall && business.description ? (
            <span className="mt-2 line-clamp-3 block text-xs leading-5 text-muted-foreground">
              {business.description}
            </span>
          ) : null}
        </span>
      </button>
      <div className="flex items-center justify-end gap-1 border-t border-border/60 px-3 py-2">
        <IconActionButton
          label={business.isSaved ? "لغو ذخیره کسب‌وکار" : "ذخیره کسب‌وکار"}
          active={business.isSaved}
          activeClassName="bg-accent text-brand"
          pending={pendingAction === "save"}
          onClick={() => onToggleSave(business)}
        >
          <Bookmark
            className={cn("size-4", business.isSaved && "fill-current")}
            strokeWidth={1.75}
          />
        </IconActionButton>
        <IconActionButton
          label={business.isLiked ? "لغو پسندیدن کسب‌وکار" : "پسندیدن کسب‌وکار"}
          active={business.isLiked}
          activeClassName="bg-destructive/10 text-destructive"
          pending={pendingAction === "like"}
          onClick={() => onToggleLike(business)}
        >
          <Heart
            className={cn("size-4", business.isLiked && "fill-current")}
            strokeWidth={1.75}
          />
        </IconActionButton>
        <IconActionButton
          label="گزارش کسب‌وکار"
          pending={pendingAction === "report"}
          onClick={() => onReport(business)}
        >
          <Flag className="size-4" strokeWidth={1.75} />
        </IconActionButton>
      </div>
    </article>
  );
}

function HouseAdCard({ ad }: { ad: HouseAdData }) {
  const Icon =
    ad.icon === "subscription"
      ? Crown
      : ad.icon === "combined"
        ? Sparkles
        : TrendingUp;
  return (
    <article
      data-code={ad.id}
      className="flex min-h-[260px] flex-col justify-between rounded-2xl border border-brand/40 bg-gradient-to-br from-brand/10 via-accent/40 to-card p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand">
          <Megaphone className="size-3.5" strokeWidth={1.75} />
          {ad.badge}
        </span>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
          <Icon className="size-6" strokeWidth={1.75} />
        </span>
      </div>
      <div className="mt-4 space-y-2">
        <h3 className="text-base font-bold leading-6">{ad.title}</h3>
        <p className="text-sm leading-6 text-muted-foreground">
          {ad.description}
        </p>
      </div>
      <Link
        href={ad.href}
        className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {ad.ctaLabel}
        <ArrowLeft className="size-4" strokeWidth={1.75} />
      </Link>
    </article>
  );
}

function DirectoryListSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center gap-3">
        <Skeleton className="size-28 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-1 border-t border-border/60 pt-2">
        <Skeleton className="size-8 rounded-lg" />
        <Skeleton className="size-8 rounded-lg" />
        <Skeleton className="size-8 rounded-lg" />
      </div>
    </div>
  );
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
      برای مشاهده جزئیات، یک کسب‌وکار را از لیست انتخاب کنید.
    </div>
  );
}

export function BusinessDirectory({
  mode,
  basePath,
  initialItems,
  initialTotal,
  categories,
  cities,
  initialSearch = "",
  initialCity = "",
  initialCategory = "",
  initialSort,
  initialTopAds = [],
  initialHasMore,
}: BusinessDirectoryProps) {
  const router = useRouter();
  const storageKey = `business-directory:${basePath}`;
  const normalizedInitialSort = normalizeSort(initialSort);

  const [search, setSearch] = useState(initialSearch);
  const [city, setCity] = useState(initialCity);
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState<BusinessSort>(normalizedInitialSort);
  const [items, setItems] = useState<BusinessCardData[]>(initialItems);
  const [topAds, setTopAds] = useState<BusinessCardData[]>(initialTopAds);
  const [page, setPage] = useState(initialItems.length > 0 ? 1 : 0);
  const [hasMore, setHasMore] = useState(
    initialHasMore ?? initialItems.length < initialTotal,
  );
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [detail, setDetail] = useState<BusinessDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    code: string;
    type: InteractionAction;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<BusinessCardData | null>(
    null,
  );
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [reportError, setReportError] = useState("");
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const detailCache = useRef(new Map<string, BusinessDetailData>());
  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const restoringRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);

  const hasFilters = Boolean(search.trim() || city || category);

  const persistState = useCallback(() => {
    if (restoringRef.current) return;
    try {
      if (sessionStorage.getItem("business-directory:restore") === "1") return;
      const payload: SavedDirectoryState = {
        search,
        city,
        category,
        sort,
        selectedCode,
        loadedCount: items.length,
        scrollTop: listRef.current?.scrollTop ?? 0,
        savedAt: Date.now(),
      };
      sessionStorage.setItem(storageKey, JSON.stringify(payload));
      sessionStorage.setItem("business-directory:last", basePath);
    } catch {
      // Ignore storage failures.
    }
  }, [
    basePath,
    category,
    city,
    items.length,
    search,
    selectedCode,
    sort,
    storageKey,
  ]);

  useEffect(() => {
    persistState();
  }, [persistState]);

  useEffect(() => {
    try {
      sessionStorage.setItem("business-directory:last", basePath);
      if (sessionStorage.getItem("business-directory:restore") !== "1") return;
      sessionStorage.removeItem("business-directory:restore");
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedDirectoryState;
      if (!saved || Date.now() - (saved.savedAt ?? 0) > 60 * 60 * 1000) return;

      restoringRef.current = true;
      const savedSort = normalizeSort(saved.sort);
      const savedFilters: Filters = {
        search: saved.search ?? "",
        city: saved.city ?? "",
        category: saved.category ?? "",
      };
      setSearch(savedFilters.search);
      setCity(savedFilters.city);
      setCategory(savedFilters.category);
      setSort(savedSort);
      setLoading(true);
      setItems([]);
      setHasMore(false);

      const targetCount = Math.max(saved.loadedCount ?? PAGE_SIZE, PAGE_SIZE);
      const pages = Math.ceil(targetCount / PAGE_SIZE);
      const requestId = ++requestIdRef.current;
      void (async () => {
        const collected: BusinessCardData[] = [];
        let totalCount = 0;
        let lastHasMore = false;
        for (let currentPage = 1; currentPage <= pages; currentPage += 1) {
          const data = await fetchBusinessesPage(
            currentPage,
            savedFilters,
            savedSort,
          );
          if (requestId !== requestIdRef.current) return;
          if (currentPage === 1) {
            setTopAds(data.topAds ?? []);
          }
          collected.push(...data.items);
          totalCount = data.total;
          lastHasMore =
            data.hasMore ?? data.page * data.pageSize < data.total;
          if (!lastHasMore) break;
        }
        setItems(collected);
        setPage(Math.ceil(collected.length / PAGE_SIZE));
        setHasMore(lastHasMore || collected.length < totalCount);
        setSelectedCode(saved.selectedCode ?? null);
        setLoading(false);
        restoringRef.current = false;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (saved.scrollTop && listRef.current) {
              listRef.current.scrollTop = saved.scrollTop;
            }
            if (saved.selectedCode) {
              const element = listRef.current?.querySelector(
                `[data-code="${saved.selectedCode}"]`,
              );
              element?.scrollIntoView({ block: "nearest" });
            }
          });
        });
      })().catch(() => {
        restoringRef.current = false;
        setLoading(false);
        setItems(initialItems);
        setTopAds(initialTopAds);
        setHasMore(initialHasMore ?? initialItems.length < initialTotal);
      });
    } catch {
      restoringRef.current = false;
    }
  }, [
    basePath,
    initialHasMore,
    initialItems,
    initialTopAds,
    initialTotal,
    storageKey,
  ]);

  useEffect(() => {
    setSearch(initialSearch);
    setCity(initialCity);
    setCategory(initialCategory);
    setSort(normalizedInitialSort);
    setItems(initialItems);
    setTopAds(initialTopAds);
    setPage(initialItems.length > 0 ? 1 : 0);
    setHasMore(initialHasMore ?? initialItems.length < initialTotal);
    setSelectedCode(null);
  }, [
    initialSearch,
    initialCity,
    initialCategory,
    normalizedInitialSort,
    initialHasMore,
    initialItems,
    initialTopAds,
    initialTotal,
  ]);

  useEffect(() => {
    if (!selectedCode) {
      setDetail(null);
      return;
    }
    const cacheKey = `${mode}:${selectedCode}`;
    const cached = detailCache.current.get(cacheKey);
    if (cached) {
      setDetail(cached);
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetail(null);
    setDetailLoading(true);
    const view = mode === "card" ? "card" : "business";
    apiRequest<BusinessDetailData>(`/businesses/${selectedCode}?view=${view}`)
      .then((data) => {
        if (cancelled) return;
        detailCache.current.set(cacheKey, data);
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
  }, [mode, selectedCode]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (!modalOpen && !reportTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (reportTarget) {
        setReportTarget(null);
      } else {
        setModalOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [modalOpen, reportTarget]);

  function applyFilters(next: Filters, nextSort: BusinessSort) {
    setSearch(next.search);
    setCity(next.city);
    setCategory(next.category);
    setSort(nextSort);
    setSelectedCode(null);
    setModalOpen(false);
    setItems([]);
    setPage(1);
    setHasMore(false);
    setLoading(true);
    listRef.current?.scrollTo({ top: 0 });
    const requestId = ++requestIdRef.current;
    fetchBusinessesPage(1, next, nextSort)
      .then((data) => {
        if (requestId !== requestIdRef.current) return;
        setItems(data.items);
        setTopAds(data.topAds ?? []);
        setHasMore(data.hasMore ?? data.page * data.pageSize < data.total);
        setPage(1);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setItems([]);
        setTopAds([]);
        setHasMore(false);
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
    try {
      const queryString = buildQueryString(next, nextSort);
      window.history.replaceState(
        null,
        "",
        queryString ? `${basePath}?${queryString}` : basePath,
      );
    } catch {
      // Ignore history failures.
    }
  }

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || loading || !hasMore) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const data = await fetchBusinessesPage(
        nextPage,
        { search, city, category },
        sort,
      );
      setItems((previous) => {
        const seen = new Set(previous.map(businessKey));
        return [
          ...previous,
          ...data.items.filter((item) => !seen.has(businessKey(item))),
        ];
      });
      setPage(nextPage);
      setHasMore(
        data.hasMore ??
          (nextPage * PAGE_SIZE < data.total && data.items.length > 0),
      );
    } catch {
      // Keep the current list; the next intersection retries.
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [category, city, hasMore, loading, page, search, sort]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = listRef.current;
    if (!sentinel || !root || !hasMore || loading || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { root, rootMargin: "200px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, items.length, loadMore, loading, loadingMore]);

  function handleListScroll() {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      persistState();
    });
  }

  function trackClick(business: BusinessCardData) {
    if (!business.boost?.id) {
      return;
    }
    const code = businessKey(business);
    void apiRequest(`/businesses/${code}/click`, {
      method: "POST",
      body: JSON.stringify({
        boostId: business.boost.id,
        source: business.adPlacement ?? "directory",
      }),
    }).catch(() => undefined);
  }

  function handleSelect(business: BusinessCardData) {
    const code = businessKey(business);
    trackClick(business);
    setSelectedCode(code);
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 767px)").matches
    ) {
      setModalOpen(true);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilters({ search, city, category }, sort);
  }

  function handleSortChange(nextSort: BusinessSort) {
    if (nextSort === sort) return;
    applyFilters({ search, city, category }, nextSort);
  }

  function handleReset() {
    applyFilters({ search: "", city: "", category: "" }, "newest");
  }

  function updateBusinessInteraction(
    code: string,
    patch: Pick<BusinessCardData, "isSaved" | "isLiked">,
  ) {
    setItems((previous) =>
      previous.map((item) =>
        businessKey(item) === code ? { ...item, ...patch } : item,
      ),
    );
    setTopAds((previous) =>
      previous.map((item) =>
        businessKey(item) === code ? { ...item, ...patch } : item,
      ),
    );
    setDetail((current) =>
      current && businessKey(current) === code
        ? { ...current, ...patch }
        : current,
    );
    const cacheKey = `${mode}:${code}`;
    const cached = detailCache.current.get(cacheKey);
    if (cached) {
      detailCache.current.set(cacheKey, { ...cached, ...patch });
    }
  }

  function handleInteractionError(caught: unknown) {
    if (caught instanceof ApiError && caught.status === 401) {
      router.push("/login");
      return;
    }
    setFeedback({
      tone: "error",
      message:
        caught instanceof Error ? caught.message : "خطایی رخ داد، دوباره تلاش کنید",
    });
  }

  async function toggleSave(business: BusinessCardData) {
    if (pendingAction) return;
    const code = businessKey(business);
    const nextSaved = !business.isSaved;
    setPendingAction({ code, type: "save" });
    setFeedback(null);
    try {
      const result = await apiRequest<{ saved: boolean }>(
        `/businesses/${code}/save`,
        { method: nextSaved ? "POST" : "DELETE" },
      );
      updateBusinessInteraction(code, { isSaved: result.saved });
    } catch (caught) {
      handleInteractionError(caught);
    } finally {
      setPendingAction(null);
    }
  }

  async function toggleLike(business: BusinessCardData) {
    if (pendingAction) return;
    const code = businessKey(business);
    const nextLiked = !business.isLiked;
    setPendingAction({ code, type: "like" });
    setFeedback(null);
    try {
      const result = await apiRequest<{ liked: boolean }>(
        `/businesses/${code}/like`,
        { method: nextLiked ? "POST" : "DELETE" },
      );
      updateBusinessInteraction(code, { isLiked: result.liked });
    } catch (caught) {
      handleInteractionError(caught);
    } finally {
      setPendingAction(null);
    }
  }

  function openReport(business: BusinessCardData) {
    if (pendingAction) return;
    setReportTarget(business);
    setReportReason(REPORT_REASONS[0]);
    setReportDetails("");
    setReportError("");
  }

  async function submitReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reportTarget || pendingAction) return;
    const code = businessKey(reportTarget);
    setPendingAction({ code, type: "report" });
    setReportError("");
    try {
      await apiRequest(`/businesses/${code}/reports`, {
        method: "POST",
        body: JSON.stringify({
          reason: reportReason,
          ...(reportDetails.trim() ? { details: reportDetails.trim() } : {}),
        }),
      });
      setReportTarget(null);
      setFeedback({
        tone: "success",
        message: "گزارش شما ثبت شد و در پنل ادمین بررسی می‌شود.",
      });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setReportTarget(null);
        router.push("/login");
        return;
      }
      setReportError(
        caught instanceof Error
          ? caught.message
          : "خطایی رخ داد، دوباره تلاش کنید",
      );
    } finally {
      setPendingAction(null);
    }
  }

  const detailContent = detailLoading ? (
    <DetailSkeleton />
  ) : detail ? (
    mode === "card" ? (
      <BusinessCardVisual business={detail} className="mx-auto max-w-md" />
    ) : (
      <BusinessProfileCard business={detail} />
    )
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

      {feedback ? (
        <p
          className={cn(
            "mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-xs",
            feedback.tone === "success"
              ? "bg-success/15 text-success"
              : "bg-destructive/10 text-destructive",
          )}
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="size-4 shrink-0" strokeWidth={1.75} />
          ) : null}
          {feedback.message}
        </p>
      ) : null}

      <div className="mt-3 grid min-h-0 flex-1 grid-rows-1 gap-4 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <section
          aria-label="لیست کسب‌وکارها"
          className="flex min-h-0 min-w-0 flex-col"
        >
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 pb-2">
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={sort === option.value}
                onClick={() => handleSortChange(option.value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  sort === option.value
                    ? "border-brand bg-accent text-accent-foreground"
                    : "border-border text-muted-foreground hover:bg-muted",
                )}
              >
                {option.label}
              </button>
            ))}
            {hasFilters ? (
              <button
                type="button"
                onClick={handleReset}
                className="ms-auto text-xs font-medium text-brand hover:underline"
              >
                پاک کردن فیلترها
              </button>
            ) : null}
          </div>

          <div
            ref={listRef}
            onScroll={handleListScroll}
            className="min-h-0 flex-1 overflow-y-auto pe-1"
          >
            {loading ? (
              <div className="flex flex-col gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <DirectoryListSkeleton key={index} />
                ))}
              </div>
            ) : (
              <>
                {topAds.length > 0 ? (
                  <div className="mb-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-brand">
                      <Megaphone className="size-4" strokeWidth={1.75} />
                      تبلیغات
                    </div>
                    <div className="flex flex-col gap-2">
                      {topAds.map((business) => {
                        const code = businessKey(business);
                        return (
                          <DirectoryListItem
                            key={`top-${code}`}
                            business={business}
                            active={selectedCode === code}
                            pendingAction={
                              pendingAction?.code === code
                                ? pendingAction.type
                                : null
                            }
                            onSelect={handleSelect}
                            onToggleSave={toggleSave}
                            onToggleLike={toggleLike}
                            onReport={openReport}
                          />
                        );
                      })}
                    </div>
                  </div>
                ) : null}
                {items.length === 0 && topAds.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center text-sm text-muted-foreground">
                    هنوز کسب‌وکاری با این مشخصات ثبت نشده است.
                  </div>
                ) : items.length > 0 ? (
                  <>
                    <div className="flex flex-col gap-2">
                      {items.map((business) => {
                        const code = businessKey(business);
                        if (business.houseAd) {
                          return (
                            <HouseAdCard
                              key={code}
                              ad={business.houseAd}
                            />
                          );
                        }
                        if (business.bannerAd) {
                          return (
                            <BannerAdCard
                              key={code}
                              ad={business.bannerAd}
                              path={basePath}
                              citySlug={city}
                              categorySlug={category}
                            />
                          );
                        }
                        return (
                          <DirectoryListItem
                            key={code}
                            business={business}
                            tall={business.adPlacement === "in-list"}
                            active={selectedCode === code}
                            pendingAction={
                              pendingAction?.code === code
                                ? pendingAction.type
                                : null
                            }
                            onSelect={handleSelect}
                            onToggleSave={toggleSave}
                            onToggleLike={toggleLike}
                            onReport={openReport}
                          />
                        );
                      })}
                    </div>
                    {hasMore ? (
                      <div
                        ref={sentinelRef}
                        className="flex justify-center py-4 text-muted-foreground"
                      >
                        {loadingMore ? (
                          <div className="w-full">
                            <DirectoryListSkeleton />
                          </div>
                        ) : (
                          <span className="text-xs">در حال بارگذاری…</span>
                        )}
                      </div>
                    ) : null}
                  </>
                ) : null}
              </>
            )}
          </div>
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
              <h2 className="text-sm font-semibold">
                {mode === "card" ? "کارت ویزیت" : "جزئیات کسب‌وکار"}
              </h2>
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

      {reportTarget ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="گزارش کسب‌وکار"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setReportTarget(null);
            }
          }}
        >
          <form
            onSubmit={submitReport}
            className="w-full rounded-t-3xl border-t border-border bg-card p-5 shadow-xl sm:max-w-md sm:rounded-2xl sm:border"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Flag className="size-4 text-destructive" strokeWidth={1.75} />
                  گزارش کسب‌وکار
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {reportTarget.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="بستن"
                onClick={() => setReportTarget(null)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="report-reason"
                  className="mb-1.5 block text-sm font-medium"
                >
                  دلیل گزارش
                </label>
                <Select
                  id="report-reason"
                  value={reportReason}
                  onChange={(event) => setReportReason(event.target.value)}
                >
                  {REPORT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label
                  htmlFor="report-details"
                  className="mb-1.5 block text-sm font-medium"
                >
                  توضیحات (اختیاری)
                </label>
                <Textarea
                  id="report-details"
                  value={reportDetails}
                  onChange={(event) => setReportDetails(event.target.value)}
                  placeholder="جزئیات بیشتری درباره گزارش بنویسید"
                  maxLength={1000}
                />
              </div>
            </div>

            {reportError ? (
              <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {reportError}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportTarget(null)}
                disabled={pendingAction?.type === "report"}
              >
                انصراف
              </Button>
              <Button
                type="submit"
                variant="danger"
                loading={pendingAction?.type === "report"}
              >
                ثبت گزارش
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
