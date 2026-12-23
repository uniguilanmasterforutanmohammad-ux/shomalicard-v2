/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class BadRequestException extends Error {}
  return { BadRequestException };
});

import {
  computeBannerActualCost,
  computeBannerExtraCharge,
  computeBannerPrice,
  composeBannerPrompt,
  estimateBannerTokens,
  extractBannerHtmlFromModelOutput,
  insertBannerAds,
  normalizeBannerTargetUrl,
  parseTgjuUsdRate,
  sanitizeBannerHtml,
} from "./banner-ad.helpers";

describe("banner-ad helpers", () => {
  it("removes scripts, event handlers and javascript URLs from banner HTML", () => {
    const result = sanitizeBannerHtml(
      '<style>.x{color:red}</style><div onclick="alert(1)">سلام</div><script>alert(1)</script><a href="javascript:alert(1)">لینک</a>',
    );

    expect(result).toContain("<style>.x{color:red}</style>");
    expect(result).toContain("سلام");
    expect(result).not.toContain("script");
    expect(result).not.toContain("onclick");
    expect(result).not.toContain("javascript:");
  });

  it("extracts the HTML fragment from a fenced model response", () => {
    const result = extractBannerHtmlFromModelOutput(
      "```html\n<section class=\"banner-root\"><style>.banner-root{}</style><h1>تخفیف</h1></section>\n```",
    );

    expect(result).toContain('class="banner-root"');
    expect(result).not.toContain("```");
  });

  it("replaces prompt placeholders with supplied values", () => {
    const result = composeBannerPrompt(
      "کسب‌وکار {businessName} در {cityName} با رنگ {primaryColor}",
      {
        businessName: "فروشگاه نمونه",
        cityName: "رشت",
        primaryColor: "#0a66c2",
      },
    );

    expect(result).toContain("فروشگاه نمونه");
    expect(result).toContain("رشت");
    expect(result).toContain("#0a66c2");
  });

  it("rejects unsafe banner target protocols", () => {
    expect(() => normalizeBannerTargetUrl("javascript:alert(1)")).toThrow();
    expect(() => normalizeBannerTargetUrl("/\\evil.example")).toThrow();
    expect(normalizeBannerTargetUrl("/businesses/demo")).toBe(
      "/businesses/demo",
    );
  });

  it("inserts a banner after every N countable cards", () => {
    const items = Array.from({ length: 7 }, (_, index) => ({
      id: `card-${index}`,
      countable: true,
    }));
    const result = insertBannerAds({
      items,
      ads: [{ id: "ad-1" }],
      insertEvery: 3,
      random: () => 0.5,
      isCountable: (item) => item.countable,
      createBannerItem: (ad, index) => ({
        id: `banner-${ad.id}-${index}`,
        countable: false,
      }),
    });

    expect(result.map((item) => item.id)).toEqual([
      "card-0",
      "card-1",
      "card-2",
      "banner-ad-1-1",
      "card-3",
      "card-4",
      "card-5",
      "banner-ad-1-2",
      "card-6",
    ]);
  });

  it("estimates prompt tokens from text length", () => {
    expect(estimateBannerTokens("")).toBe(0);
    expect(estimateBannerTokens("سلام دنیا")).toBeGreaterThan(0);
  });

  it("parses the TGJU USD rate and converts Rial to Toman", () => {
    const html =
      '<span class="price" data-col="info.last_trade.PDrCotVal">2,900,900</span>';
    expect(parseTgjuUsdRate(html)).toEqual({
      rial: 2900900,
      toman: 290090,
    });
    expect(parseTgjuUsdRate("<span>no price</span>")).toBeNull();
  });

  it("uses the admin minimum price when it is higher than token cost", () => {
    expect(
      computeBannerPrice({
        promptTokens: 1000,
        completionTokens: 4000,
        promptPriceUsd: 0.000000027,
        completionPriceUsd: 0.000000135,
        usdRateToman: 290090,
        minPrice: 1500,
      }),
    ).toMatchObject({ costToman: 165, finalPrice: 1500 });
  });

  it("uses the computed token cost when it is higher than the minimum price", () => {
    expect(
      computeBannerPrice({
        promptTokens: 100000,
        completionTokens: 400000,
        promptPriceUsd: 0.000001,
        completionPriceUsd: 0.000002,
        usdRateToman: 300000,
        minPrice: 1500,
      }),
    ).toMatchObject({ costToman: 270000, finalPrice: 270000 });
  });

  it("does not charge extra when the actual cost is below the admin minimum", () => {
    expect(
      computeBannerExtraCharge({
        actualCostToman: 40,
        estimatedCostToman: 30,
        minPrice: 54,
        paidPrice: 54,
      }),
    ).toBe(0);
  });

  it("does not charge extra when the actual cost is below the initial estimate", () => {
    expect(
      computeBannerExtraCharge({
        actualCostToman: 80,
        estimatedCostToman: 100,
        minPrice: 54,
        paidPrice: 100,
      }),
    ).toBe(0);
  });

  it("charges the difference when the actual cost exceeds both the minimum and the estimate", () => {
    expect(
      computeBannerExtraCharge({
        actualCostToman: 130,
        estimatedCostToman: 100,
        minPrice: 54,
        paidPrice: 100,
      }),
    ).toBe(30);
  });

  it("never charges more than the difference from the paid price", () => {
    expect(
      computeBannerExtraCharge({
        actualCostToman: 90,
        estimatedCostToman: 40,
        minPrice: 54,
        paidPrice: 100,
      }),
    ).toBe(0);
  });

  it("uses Chabokan's reported USD cost when present", () => {
    expect(
      computeBannerActualCost({
        reportedCostUsd: 0.00095,
        promptTokens: 515,
        completionTokens: 2218,
        promptPriceUsd: 0.000000027,
        completionPriceUsd: 0.000000135,
        usdRateToman: 290090,
      }),
    ).toEqual({
      costUsd: 0.00095,
      costToman: 276,
      source: "REPORTED",
    });
  });

  it("falls back to token pricing when no reported cost is available", () => {
    expect(
      computeBannerActualCost({
        reportedCostUsd: null,
        promptTokens: 515,
        completionTokens: 2218,
        promptPriceUsd: 0.000000027,
        completionPriceUsd: 0.000000135,
        usdRateToman: 290090,
      }),
    ).toEqual({
      costUsd: 0.000313335,
      costToman: 91,
      source: "TOKEN_ESTIMATE",
    });
  });

  it("ignores a zero reported cost and estimates from tokens", () => {
    expect(
      computeBannerActualCost({
        reportedCostUsd: 0,
        promptTokens: 1000,
        completionTokens: 1000,
        promptPriceUsd: 0.0000001,
        completionPriceUsd: 0.0000002,
        usdRateToman: 100000,
      }),
    ).toEqual({
      costUsd: 0.0003,
      costToman: 30,
      source: "TOKEN_ESTIMATE",
    });
  });
});
