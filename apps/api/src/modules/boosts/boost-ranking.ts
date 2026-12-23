export const BOOST_SLUGS = {
  LADDER: "ladder",
  TARGETED_LADDER: "targeted-ladder",
  TOP_AD: "top-ad",
  IN_LIST_AD: "in-list-ad",
  FEATURED: "featured",
} as const;

export type BoostSlug = (typeof BOOST_SLUGS)[keyof typeof BOOST_SLUGS];

export const BOOST_PLACEMENTS: Record<string, string> = {
  [BOOST_SLUGS.LADDER]: "top",
  [BOOST_SLUGS.TARGETED_LADDER]: "targeted-top",
  [BOOST_SLUGS.TOP_AD]: "top-ad",
  [BOOST_SLUGS.IN_LIST_AD]: "in-list-ad",
  [BOOST_SLUGS.FEATURED]: "featured",
};

export function isLadderSlug(slug: string): boolean {
  return slug === BOOST_SLUGS.LADDER || slug === BOOST_SLUGS.TARGETED_LADDER;
}

export function isScheduledBoostSlug(slug: string): boolean {
  return slug === BOOST_SLUGS.TOP_AD || slug === BOOST_SLUGS.FEATURED;
}

export function boostIconKey(slug: string): string {
  switch (slug) {
    case BOOST_SLUGS.TARGETED_LADDER:
      return "target";
    case BOOST_SLUGS.TOP_AD:
      return "megaphone";
    case BOOST_SLUGS.IN_LIST_AD:
      return "badge-percent";
    case BOOST_SLUGS.FEATURED:
      return "star";
    case BOOST_SLUGS.LADDER:
    default:
      return "trending-up";
  }
}

export interface BoostCandidate {
  businessId: string;
  slug: string;
  startedAt: Date;
  expiresAt: Date | null;
  citySlug?: string | null;
  categorySlug?: string | null;
}

export interface BoostInfo {
  slug: string;
  label: string;
  startedAt: Date;
  expiresAt: Date | null;
}

export function isBoostActive(
  boost: { status?: string; startedAt?: Date; expiresAt: Date | null },
  now = new Date(),
): boolean {
  if (
    boost.status !== undefined &&
    boost.status !== "ACTIVE" &&
    boost.status !== "SCHEDULED"
  ) {
    return false;
  }
  if (boost.startedAt && boost.startedAt.getTime() > now.getTime()) {
    return false;
  }
  return !boost.expiresAt || boost.expiresAt.getTime() > now.getTime();
}

export interface ApplicableBoostEntry {
  businessId: string;
  startedAt: Date;
}

/**
 * Returns the boosted businesses that apply to a newest list, in display
 * order. "ladder" only applies to the unfiltered list; "targeted-ladder"
 * applies when the list is filtered by the business's own city and category.
 */
export function applicableBoostEntries(
  boosts: BoostCandidate[],
  filters: { city?: string; category?: string; search?: string },
  now = new Date(),
): ApplicableBoostEntry[] {
  const hasFilter = Boolean(filters.city || filters.category || filters.search);
  const applicable = boosts
    .filter((boost) => isBoostActive(boost, now))
    .filter((boost) => {
      if (boost.slug === BOOST_SLUGS.LADDER) {
        return !hasFilter;
      }
      if (boost.slug === BOOST_SLUGS.TARGETED_LADDER) {
        return Boolean(
          filters.city &&
            filters.category &&
            boost.citySlug === filters.city &&
            boost.categorySlug === filters.category,
        );
      }
      return false;
    })
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());

  const seen = new Set<string>();
  const entries: ApplicableBoostEntry[] = [];
  for (const boost of applicable) {
    if (seen.has(boost.businessId)) {
      continue;
    }
    seen.add(boost.businessId);
    entries.push({ businessId: boost.businessId, startedAt: boost.startedAt });
  }
  return entries;
}

export function applicableBoostBusinessIds(
  boosts: BoostCandidate[],
  filters: { city?: string; category?: string; search?: string },
  now = new Date(),
): string[] {
  return applicableBoostEntries(boosts, filters, now).map(
    (entry) => entry.businessId,
  );
}

/**
 * Merges boosted businesses into a newest-first list. A boosted business is
 * treated as if it were created at the moment the boost started, so it moves
 * to the top once and any business created later naturally ranks above it.
 */
export function mergeNewestWithBoosted<T extends { id: string; createdAt: Date }>(
  boosted: Array<{ item: T; startedAt: Date }>,
  normal: T[],
): T[] {
  const merged = [
    ...boosted.map((entry) => ({
      item: entry.item,
      effectiveAt: Math.max(
        entry.startedAt.getTime(),
        entry.item.createdAt.getTime(),
      ),
      boosted: true,
    })),
    ...normal.map((item) => ({
      item,
      effectiveAt: item.createdAt.getTime(),
      boosted: false,
    })),
  ];
  merged.sort((a, b) => {
    if (b.effectiveAt !== a.effectiveAt) {
      return b.effectiveAt - a.effectiveAt;
    }
    return Number(b.boosted) - Number(a.boosted);
  });
  return merged.map((entry) => entry.item);
}

/** Picks the strongest active boost for a single business. */
export function pickActiveBoost<T extends { slug: string; startedAt: Date }>(
  boosts: T[],
): T | null {
  if (boosts.length === 0) {
    return null;
  }
  const priority = (slug: string) => {
    switch (slug) {
      case BOOST_SLUGS.TOP_AD:
        return 0;
      case BOOST_SLUGS.LADDER:
        return 1;
      case BOOST_SLUGS.TARGETED_LADDER:
        return 2;
      case BOOST_SLUGS.FEATURED:
        return 3;
      case BOOST_SLUGS.IN_LIST_AD:
        return 4;
      default:
        return 5;
    }
  };
  return [...boosts].sort((a, b) => {
    const diff = priority(a.slug) - priority(b.slug);
    if (diff !== 0) {
      return diff;
    }
    return b.startedAt.getTime() - a.startedAt.getTime();
  })[0];
}

export function remainingDays(
  expiresAt: Date | null,
  now = new Date(),
): number | null {
  if (!expiresAt) {
    return null;
  }
  const diff = expiresAt.getTime() - now.getTime();
  if (diff <= 0) {
    return 0;
  }
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

const DAY_MS = 24 * 60 * 60 * 1000;

export interface TopAdSchedule {
  startsAt: Date;
  expiresAt: Date;
  queued: boolean;
}

/**
 * Schedules a new top-ad slot. Existing active/scheduled top-ad intervals are
 * packed into at most `maxSlots` parallel lanes; the new ad starts in the lane
 * that becomes free first. When all lanes are busy the start date is in the
 * future, so the caller can warn the buyer and confirm before payment.
 */
export function computeTopAdSchedule(input: {
  now: Date;
  durationDays: number;
  maxSlots: number;
  existing: Array<{ startedAt: Date; expiresAt: Date | null }>;
}): TopAdSchedule {
  const nowMs = input.now.getTime();
  const durationMs = Math.max(1, input.durationDays) * DAY_MS;
  const capacity = Math.max(1, input.maxSlots);
  const laneEnds = Array.from({ length: capacity }, () => nowMs);

  const intervals = input.existing
    .map((item) => {
      const start = Math.max(item.startedAt.getTime(), nowMs);
      const end = item.expiresAt
        ? item.expiresAt.getTime()
        : start + durationMs;
      return { start, end };
    })
    .filter((item) => item.end > nowMs)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  for (const interval of intervals) {
    let assigned = false;
    for (let lane = 0; lane < capacity; lane += 1) {
      if (laneEnds[lane] <= interval.start) {
        laneEnds[lane] = Math.max(laneEnds[lane], interval.end);
        assigned = true;
        break;
      }
    }
    if (!assigned) {
      let earliestLane = 0;
      for (let lane = 1; lane < capacity; lane += 1) {
        if (laneEnds[lane] < laneEnds[earliestLane]) {
          earliestLane = lane;
        }
      }
      laneEnds[earliestLane] = Math.max(
        laneEnds[earliestLane],
        interval.end,
      );
    }
  }

  const earliest = Math.min(...laneEnds);
  const startsAt = new Date(Math.max(earliest, nowMs));
  return {
    startsAt,
    expiresAt: new Date(startsAt.getTime() + durationMs),
    queued: startsAt.getTime() > nowMs + 1000,
  };
}

export interface BoostReport {
  views: number;
  clicks: number;
  baselineViews: number;
  increasePercent: number | null;
  clickRate: number | null;
  periodStart: Date;
  periodEnd: Date;
}

/**
 * Compares the boost window with the same-length window immediately before the
 * purchase. Views are attributed to the boost via `BusinessView.boostId` and
 * clicks via `BusinessClick.boostId`.
 */
export function computeBoostReport(
  boost: { id: string; startedAt: Date; expiresAt: Date | null },
  views: Array<{ boostId: string | null; createdAt: Date }>,
  clicks: Array<{ boostId: string | null; createdAt: Date }>,
  now = new Date(),
): BoostReport {
  const nowMs = now.getTime();
  const startMs = boost.startedAt.getTime();
  if (startMs > nowMs) {
    return {
      views: 0,
      clicks: 0,
      baselineViews: 0,
      increasePercent: null,
      clickRate: null,
      periodStart: new Date(startMs),
      periodEnd: new Date(startMs),
    };
  }

  const rawEndMs = boost.expiresAt ? boost.expiresAt.getTime() : nowMs;
  const endMs = Math.max(startMs, Math.min(rawEndMs, nowMs));
  const durationMs = Math.max(endMs - startMs, DAY_MS);
  const baselineStartMs = startMs - durationMs;

  let boostViews = 0;
  let baselineViews = 0;
  for (const view of views) {
    const at = view.createdAt.getTime();
    if (view.boostId === boost.id && at >= startMs && at <= endMs) {
      boostViews += 1;
    }
    if (at >= baselineStartMs && at < startMs) {
      baselineViews += 1;
    }
  }

  let boostClicks = 0;
  for (const click of clicks) {
    const at = click.createdAt.getTime();
    if (click.boostId === boost.id && at >= startMs && at <= endMs) {
      boostClicks += 1;
    }
  }

  return {
    views: boostViews,
    clicks: boostClicks,
    baselineViews,
    increasePercent:
      baselineViews > 0
        ? Math.round(((boostViews - baselineViews) / baselineViews) * 100)
        : null,
    clickRate:
      boostViews > 0 ? Math.round((boostClicks / boostViews) * 100) : null,
    periodStart: new Date(startMs),
    periodEnd: new Date(endMs),
  };
}

/**
 * Computes the expiry for a new boost. One-time packages never expire by days
 * (each payment is a single promotion event); duration packages extend any
 * still-active expiry of the same package.
 */
export function computeBoostExpiresAt(
  existingExpiresAt: Date | null,
  durationDays: number,
  now = new Date(),
  isOneTime = false,
): Date | null {
  if (isOneTime) {
    return null;
  }
  const base =
    existingExpiresAt && existingExpiresAt > now ? existingExpiresAt : now;
  return new Date(base.getTime() + durationDays * DAY_MS);
}
