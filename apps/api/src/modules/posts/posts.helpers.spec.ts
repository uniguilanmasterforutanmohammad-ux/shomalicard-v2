/// <reference types="jest" />

import {
  isPostPubliclyVisible,
  isPostingAllowed,
  parsePostImages,
  resolvePostStatus,
  validatePostContent,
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
