/// <reference types="jest" />

import { HouseAdInfo } from "./house-ads";
import { insertInListAds, InListAdItem } from "./in-list-ads";

function normalItem(index: number): InListAdItem {
  return {
    id: `business-${index}`,
    slug: `business-${index}`,
    adPlacement: null,
    houseAd: null,
  };
}

function paidAd(index: number): InListAdItem {
  return {
    id: `paid-${index}`,
    slug: `paid-${index}`,
    adPlacement: "in-list",
    houseAd: null,
  };
}

function houseAd(index: number): InListAdItem {
  const ad: HouseAdInfo = {
    id: `house-${index}`,
    kind: "boost",
    badge: "تبلیغات",
    title: `House ${index}`,
    description: "Promo",
    ctaLabel: "CTA",
    href: "/business",
    icon: "boost",
  };
  return {
    id: ad.id,
    slug: ad.id,
    adPlacement: "house",
    houseAd: ad,
  };
}

describe("insertInListAds", () => {
  it("fills the interval with house ads even when no paid ads exist", () => {
    const items = Array.from({ length: 10 }, (_, index) => normalItem(index));
    const result = insertInListAds(items, [], [houseAd(1), houseAd(2)], {
      page: 1,
      pageSize: 10,
      insertEvery: 5,
      random: () => 0.2,
    });

    expect(result).toHaveLength(12);
    expect(result[5].houseAd).toBeTruthy();
    expect(result[11].houseAd).toBeTruthy();
  });

  it("gives each house ad slot a unique key per page", () => {
    const items = Array.from({ length: 10 }, (_, index) => normalItem(index));
    const result = insertInListAds(items, [], [houseAd(1), houseAd(2)], {
      page: 2,
      pageSize: 10,
      insertEvery: 5,
      random: () => 0.2,
    });

    const houseItems = result.filter((item) => item.houseAd);
    expect(houseItems).toHaveLength(2);
    expect(new Set(houseItems.map((item) => item.id)).size).toBe(2);
    expect(houseItems.every((item) => item.id.includes("-p2-"))).toBe(true);
  });

  it("can force house-only slots even when paid ads are available", () => {
    const items = Array.from({ length: 10 }, (_, index) => normalItem(index));
    const result = insertInListAds(items, [paidAd(1)], [houseAd(1)], {
      page: 1,
      pageSize: 10,
      insertEvery: 5,
      random: () => 0,
    });

    expect(result.some((item) => item.adPlacement === "in-list")).toBe(false);
    expect(result.filter((item) => item.houseAd)).toHaveLength(2);
  });

  it("uses paid ads first and falls back to house ads when exhausted", () => {
    const items = Array.from({ length: 15 }, (_, index) => normalItem(index));
    const result = insertInListAds(
      items,
      [paidAd(1), paidAd(2)],
      [houseAd(1)],
      {
        page: 1,
        pageSize: 15,
        insertEvery: 5,
        random: () => 0.9,
      },
    );

    const paid = result.filter((item) => item.adPlacement === "in-list");
    const house = result.filter((item) => item.houseAd);
    expect(paid.map((item) => item.id).sort()).toEqual(["paid-1", "paid-2"]);
    expect(house).toHaveLength(1);
  });
});
