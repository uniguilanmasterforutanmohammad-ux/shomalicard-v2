/// <reference types="jest" />

import {
  applicableBoostBusinessIds,
  applicableBoostEntries,
  computeBoostReport,
  computeBoostExpiresAt,
  computeTopAdSchedule,
  isScheduledBoostSlug,
  mergeNewestWithBoosted,
  pickActiveBoost,
  remainingDays,
} from "./boost-ranking";

describe("applicableBoostBusinessIds", () => {
  const now = new Date("2026-01-10T00:00:00.000Z");

  const ladderBoost = {
    businessId: "b1",
    slug: "ladder",
    startedAt: new Date("2026-01-09T00:00:00.000Z"),
    expiresAt: null,
  };

  it("applies ladder boosts only to the unfiltered list", () => {
    expect(applicableBoostBusinessIds([ladderBoost], {}, now)).toEqual(["b1"]);
    expect(
      applicableBoostBusinessIds([ladderBoost], { city: "rasht" }, now),
    ).toEqual([]);
    expect(
      applicableBoostBusinessIds(
        [ladderBoost],
        { city: "rasht", category: "cafe" },
        now,
      ),
    ).toEqual([]);
    expect(
      applicableBoostBusinessIds([ladderBoost], { search: "کافه" }, now),
    ).toEqual([]);
  });

  it("returns boost start times for ordering", () => {
    expect(applicableBoostEntries([ladderBoost], {}, now)).toEqual([
      { businessId: "b1", startedAt: ladderBoost.startedAt },
    ]);
  });

  it("only applies targeted ladder when city and category match", () => {
    const boosts = [
      {
        businessId: "b1",
        slug: "targeted-ladder",
        startedAt: new Date("2026-01-09T00:00:00.000Z"),
        expiresAt: null,
        citySlug: "rasht",
        categorySlug: "cafe",
      },
    ];
    expect(applicableBoostBusinessIds(boosts, { city: "rasht" }, now)).toEqual(
      [],
    );
    expect(
      applicableBoostBusinessIds(
        boosts,
        { city: "rasht", category: "cafe" },
        now,
      ),
    ).toEqual(["b1"]);
    expect(
      applicableBoostBusinessIds(
        boosts,
        { city: "tehran", category: "cafe" },
        now,
      ),
    ).toEqual([]);
    expect(
      applicableBoostBusinessIds(
        boosts,
        { city: "rasht", category: "cafe", search: "کافه" },
        now,
      ),
    ).toEqual(["b1"]);
  });

  it("ignores expired boosts and deduplicates businesses", () => {
    const ids = applicableBoostBusinessIds(
      [
        {
          businessId: "b1",
          slug: "ladder",
          startedAt: new Date("2026-01-09T00:00:00.000Z"),
          expiresAt: new Date("2026-01-09T12:00:00.000Z"),
        },
        {
          businessId: "b2",
          slug: "ladder",
          startedAt: new Date("2026-01-08T00:00:00.000Z"),
          expiresAt: null,
        },
        {
          businessId: "b2",
          slug: "targeted-ladder",
          startedAt: new Date("2026-01-09T00:00:00.000Z"),
          expiresAt: null,
          citySlug: "rasht",
          categorySlug: "cafe",
        },
      ],
      { city: "rasht", category: "cafe" },
      now,
    );
    expect(ids).toEqual(["b2"]);
  });

  it("does not apply featured boosts to the general business list", () => {
    const featuredBoost = {
      businessId: "b1",
      slug: "featured",
      startedAt: new Date("2026-01-09T00:00:00.000Z"),
      expiresAt: new Date("2026-01-16T00:00:00.000Z"),
    };
    expect(applicableBoostBusinessIds([featuredBoost], {}, now)).toEqual([]);
    expect(
      applicableBoostBusinessIds(
        [featuredBoost],
        { city: "rasht", category: "cafe" },
        now,
      ),
    ).toEqual([]);
  });
});

describe("mergeNewestWithBoosted", () => {
  const item = (id: string, createdAt: string) => ({
    id,
    createdAt: new Date(createdAt),
  });

  it("moves a boosted business to the top once and lets newer businesses pass it", () => {
    const boosted = [
      {
        item: item("boosted", "2026-01-01T00:00:00.000Z"),
        startedAt: new Date("2026-01-05T00:00:00.000Z"),
      },
    ];
    const normal = [
      item("newer", "2026-01-10T00:00:00.000Z"),
      item("older", "2026-01-02T00:00:00.000Z"),
    ];
    expect(mergeNewestWithBoosted(boosted, normal).map((entry) => entry.id)).toEqual([
      "newer",
      "boosted",
      "older",
    ]);
  });

  it("places the boosted business first when it is the newest effective entry", () => {
    const boosted = [
      {
        item: item("boosted", "2026-01-01T00:00:00.000Z"),
        startedAt: new Date("2026-01-09T00:00:00.000Z"),
      },
    ];
    const normal = [item("older", "2026-01-02T00:00:00.000Z")];
    expect(mergeNewestWithBoosted(boosted, normal).map((entry) => entry.id)).toEqual([
      "boosted",
      "older",
    ]);
  });
});

describe("pickActiveBoost", () => {
  it("prefers ladder over targeted ladder", () => {
    const picked = pickActiveBoost([
      {
        slug: "targeted-ladder",
        startedAt: new Date("2026-01-09T00:00:00.000Z"),
      },
      { slug: "ladder", startedAt: new Date("2026-01-08T00:00:00.000Z") },
    ]);
    expect(picked?.slug).toBe("ladder");
  });
});

describe("isScheduledBoostSlug", () => {
  it("treats top-ad and featured as slot-scheduled packages", () => {
    expect(isScheduledBoostSlug("top-ad")).toBe(true);
    expect(isScheduledBoostSlug("featured")).toBe(true);
    expect(isScheduledBoostSlug("ladder")).toBe(false);
  });
});

describe("remainingDays", () => {
  it("rounds up partial days and never goes below zero", () => {
    const now = new Date("2026-01-10T00:00:00.000Z");
    expect(
      remainingDays(new Date("2026-01-10T12:00:00.000Z"), now),
    ).toBe(1);
    expect(
      remainingDays(new Date("2026-01-09T00:00:00.000Z"), now),
    ).toBe(0);
    expect(remainingDays(null, now)).toBeNull();
  });
});

describe("computeBoostExpiresAt", () => {
  const now = new Date("2026-01-10T00:00:00.000Z");

  it("returns null for one-time packages regardless of existing expiry", () => {
    expect(
      computeBoostExpiresAt(
        new Date("2026-02-01T00:00:00.000Z"),
        30,
        now,
        true,
      ),
    ).toBeNull();
  });

  it("extends an active expiry for duration packages", () => {
    expect(
      computeBoostExpiresAt(
        new Date("2026-01-20T00:00:00.000Z"),
        10,
        now,
        false,
      )?.toISOString(),
    ).toBe("2026-01-30T00:00:00.000Z");
  });

  it("starts from now when there is no active expiry", () => {
    expect(
      computeBoostExpiresAt(null, 30, now, false)?.toISOString(),
    ).toBe("2026-02-09T00:00:00.000Z");
  });
});

describe("computeTopAdSchedule", () => {
  const now = new Date("2026-01-10T00:00:00.000Z");

  it("starts immediately when a slot is free", () => {
    const schedule = computeTopAdSchedule({
      now,
      durationDays: 7,
      maxSlots: 2,
      existing: [
        {
          startedAt: new Date("2026-01-09T00:00:00.000Z"),
          expiresAt: new Date("2026-01-16T00:00:00.000Z"),
        },
      ],
    });
    expect(schedule.queued).toBe(false);
    expect(schedule.startsAt.toISOString()).toBe(now.toISOString());
    expect(schedule.expiresAt.toISOString()).toBe(
      "2026-01-17T00:00:00.000Z",
    );
  });

  it("queues behind the earliest finishing slot when capacity is full", () => {
    const schedule = computeTopAdSchedule({
      now,
      durationDays: 7,
      maxSlots: 2,
      existing: [
        {
          startedAt: new Date("2026-01-09T00:00:00.000Z"),
          expiresAt: new Date("2026-01-16T00:00:00.000Z"),
        },
        {
          startedAt: new Date("2026-01-10T00:00:00.000Z"),
          expiresAt: new Date("2026-01-17T00:00:00.000Z"),
        },
      ],
    });
    expect(schedule.queued).toBe(true);
    expect(schedule.startsAt.toISOString()).toBe(
      "2026-01-16T00:00:00.000Z",
    );
    expect(schedule.expiresAt.toISOString()).toBe(
      "2026-01-23T00:00:00.000Z",
    );
  });

  it("chains behind already scheduled slots", () => {
    const schedule = computeTopAdSchedule({
      now,
      durationDays: 7,
      maxSlots: 1,
      existing: [
        {
          startedAt: new Date("2026-01-10T00:00:00.000Z"),
          expiresAt: new Date("2026-01-17T00:00:00.000Z"),
        },
        {
          startedAt: new Date("2026-01-17T00:00:00.000Z"),
          expiresAt: new Date("2026-01-24T00:00:00.000Z"),
        },
      ],
    });
    expect(schedule.startsAt.toISOString()).toBe(
      "2026-01-24T00:00:00.000Z",
    );
  });
});

describe("computeBoostReport", () => {
  const now = new Date("2026-01-20T00:00:00.000Z");

  it("compares boost views with the equal window before purchase", () => {
    const boost = {
      id: "boost-1",
      startedAt: new Date("2026-01-10T00:00:00.000Z"),
      expiresAt: new Date("2026-01-20T00:00:00.000Z"),
    };
    const views = [
      // baseline window (2025-12-31 .. 2026-01-10)
      { boostId: null, createdAt: new Date("2026-01-02T00:00:00.000Z") },
      { boostId: null, createdAt: new Date("2026-01-05T00:00:00.000Z") },
      // boost window
      { boostId: "boost-1", createdAt: new Date("2026-01-11T00:00:00.000Z") },
      { boostId: "boost-1", createdAt: new Date("2026-01-12T00:00:00.000Z") },
      { boostId: "boost-1", createdAt: new Date("2026-01-13T00:00:00.000Z") },
      { boostId: "boost-1", createdAt: new Date("2026-01-14T00:00:00.000Z") },
    ];
    const clicks = [
      { boostId: "boost-1", createdAt: new Date("2026-01-11T00:00:00.000Z") },
    ];
    const report = computeBoostReport(boost, views, clicks, now);
    expect(report.views).toBe(4);
    expect(report.clicks).toBe(1);
    expect(report.baselineViews).toBe(2);
    expect(report.increasePercent).toBe(100);
    expect(report.clickRate).toBe(25);
  });

  it("returns null percent when there is no baseline data", () => {
    const report = computeBoostReport(
      {
        id: "boost-1",
        startedAt: new Date("2026-01-10T00:00:00.000Z"),
        expiresAt: new Date("2026-01-20T00:00:00.000Z"),
      },
      [
        {
          boostId: "boost-1",
          createdAt: new Date("2026-01-11T00:00:00.000Z"),
        },
      ],
      [],
      now,
    );
    expect(report.baselineViews).toBe(0);
    expect(report.increasePercent).toBeNull();
  });
});
