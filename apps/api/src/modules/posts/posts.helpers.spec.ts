/// <reference types="jest" />

import {
  collectAllowedPostPhones,
  collectAllowedPostUrls,
  isPostPubliclyVisible,
  isPostingAllowed,
  parsePostImages,
  resolvePostStatus,
  validatePostContent,
  validatePostContentLinks,
  validatePostImages,
} from "./posts.helpers";

describe("resolvePostStatus", () => {
  it("auto-approves when enabled and otherwise queues for review", () => {
    expect(resolvePostStatus(true)).toBe("APPROVED");
    expect(resolvePostStatus(false)).toBe("PENDING");
  });
});

describe("isPostingAllowed", () => {
  it("requires both the global toggle and the package flag", () => {
    expect(
      isPostingAllowed({ globalEnabled: true, packagePostingEnabled: true }),
    ).toBe(true);
    expect(
      isPostingAllowed({ globalEnabled: false, packagePostingEnabled: true }),
    ).toBe(false);
    expect(
      isPostingAllowed({ globalEnabled: true, packagePostingEnabled: false }),
    ).toBe(false);
  });
});

describe("isPostPubliclyVisible", () => {
  it("only exposes approved, non-deleted posts", () => {
    expect(
      isPostPubliclyVisible({ status: "APPROVED", deletedAt: null }),
    ).toBe(true);
    expect(
      isPostPubliclyVisible({ status: "PENDING", deletedAt: null }),
    ).toBe(false);
    expect(
      isPostPubliclyVisible({
        status: "APPROVED",
        deletedAt: new Date("2026-01-01T00:00:00Z"),
      }),
    ).toBe(false);
  });
});

describe("validatePostContent", () => {
  it("rejects empty and oversized content", () => {
    expect(validatePostContent({ content: "   ", maxLength: 100 })).not.toBeNull();
    expect(
      validatePostContent({ content: "a".repeat(101), maxLength: 100 }),
    ).not.toBeNull();
    expect(
      validatePostContent({ content: "سلام", maxLength: 100 }),
    ).toBeNull();
  });
});

describe("validatePostImages", () => {
  it("enforces image toggle and count limit", () => {
    expect(
      validatePostImages({ images: [], allowImages: false, maxImages: 4 }),
    ).toBeNull();
    expect(
      validatePostImages({
        images: ["a"],
        allowImages: false,
        maxImages: 4,
      }),
    ).not.toBeNull();
    expect(
      validatePostImages({
        images: ["a", "b", "c"],
        allowImages: true,
        maxImages: 2,
      }),
    ).not.toBeNull();
    expect(
      validatePostImages({
        images: ["a", "b"],
        allowImages: true,
        maxImages: 2,
      }),
    ).toBeNull();
  });
});

describe("parsePostImages", () => {
  it("keeps only non-empty string entries", () => {
    expect(parsePostImages(["a", 1, "", "b", null])).toEqual(["a", "b"]);
    expect(parsePostImages(null)).toEqual([]);
    expect(parsePostImages({})).toEqual([]);
  });
});

describe("collectAllowedPostUrls / collectAllowedPostPhones", () => {
  it("collects non-empty social URLs and business phones", () => {
    expect(
      collectAllowedPostUrls({
        instagram: "https://instagram.com/shop",
        telegram: "",
        website: null,
      }),
    ).toEqual(["https://instagram.com/shop"]);
    expect(collectAllowedPostUrls(null)).toEqual([]);
    expect(
      collectAllowedPostPhones("09120000000", ["09121111111", "", 3]),
    ).toEqual(["09120000000", "09121111111"]);
  });
});

describe("validatePostContentLinks", () => {
  const allowedUrls = ["https://instagram.com/shop"];
  const allowedPhones = ["09120000000", "02112345678"];

  it("allows plain text and prices", () => {
    expect(
      validatePostContentLinks({
        content: "تخفیف ویژه تا ۱۵۰۰۰۰ تومان در روز جمعه",
        allowedUrls,
        allowedPhones,
      }),
    ).toBeNull();
  });

  it("allows verified business links with or without protocol", () => {
    expect(
      validatePostContentLinks({
        content: "اینستاگرام ما: https://instagram.com/shop",
        allowedUrls,
        allowedPhones,
      }),
    ).toBeNull();
    expect(
      validatePostContentLinks({
        content: "instagram.com/shop",
        allowedUrls,
        allowedPhones,
      }),
    ).toBeNull();
  });

  it("rejects unverified links and web addresses", () => {
    expect(
      validatePostContentLinks({
        content: "سایت ما example.com",
        allowedUrls,
        allowedPhones,
      }),
    ).not.toBeNull();
    expect(
      validatePostContentLinks({
        content: "https://t.me/othershop",
        allowedUrls,
        allowedPhones,
      }),
    ).not.toBeNull();
  });

  it("allows verified phones in local or international formats", () => {
    expect(
      validatePostContentLinks({
        content: "تماس: ۰۹۱۲۰۰۰۰۰۰۰",
        allowedUrls,
        allowedPhones,
      }),
    ).toBeNull();
    expect(
      validatePostContentLinks({
        content: "تماس: +989120000000",
        allowedUrls,
        allowedPhones,
      }),
    ).toBeNull();
    expect(
      validatePostContentLinks({
        content: "تلفن ثابت: 021-12345678",
        allowedUrls,
        allowedPhones,
      }),
    ).toBeNull();
  });

  it("rejects unverified phone numbers", () => {
    expect(
      validatePostContentLinks({
        content: "تماس: 09129999999",
        allowedUrls,
        allowedPhones,
      }),
    ).not.toBeNull();
  });

  it("rejects emails and handles", () => {
    expect(
      validatePostContentLinks({
        content: "ایمیل: shop@example.com",
        allowedUrls,
        allowedPhones,
      }),
    ).not.toBeNull();
    expect(
      validatePostContentLinks({
        content: "ما را در @shop دنبال کنید",
        allowedUrls,
        allowedPhones,
      }),
    ).not.toBeNull();
  });

  it("does not treat digits inside a verified link as a phone", () => {
    expect(
      validatePostContentLinks({
        content: "https://instagram.com/shop_09129999999",
        allowedUrls: ["https://instagram.com/shop_09129999999"],
        allowedPhones,
      }),
    ).toBeNull();
  });
});
