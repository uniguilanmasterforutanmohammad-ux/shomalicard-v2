/// <reference types="jest" />

import {
  DEFAULT_BUSINESS_REJECTION,
  DEFAULT_POST_REJECTION,
  mergeApprovalItems,
  normalizeApprovalType,
  normalizeRejectionReason,
} from "./approvals";

describe("normalizeApprovalType", () => {
  it("accepts known approval types and ignores anything else", () => {
    expect(normalizeApprovalType("business")).toBe("business");
    expect(normalizeApprovalType("review")).toBe("review");
    expect(normalizeApprovalType("post")).toBe("post");
    expect(normalizeApprovalType("")).toBeUndefined();
    expect(normalizeApprovalType("unknown")).toBeUndefined();
  });
});

describe("mergeApprovalItems", () => {
  it("merges every source and sorts pending items newest first", () => {
    const merged = mergeApprovalItems([
      [{ id: "b1", createdAt: new Date("2026-01-02T00:00:00Z") }],
      [{ id: "r1", createdAt: new Date("2026-01-03T00:00:00Z") }],
      [{ id: "bn1", createdAt: new Date("2026-01-01T00:00:00Z") }],
      [{ id: "rv1", createdAt: new Date("2026-01-04T00:00:00Z") }],
    ]);

    expect(merged.map((item) => item.id)).toEqual([
      "rv1",
      "r1",
      "b1",
      "bn1",
    ]);
  });
});

describe("normalizeRejectionReason", () => {
  it("uses the trimmed reason or falls back to the default", () => {
    expect(normalizeRejectionReason("  اطلاعات ناقص  ", "پیش‌فرض")).toBe(
      "اطلاعات ناقص",
    );
    expect(normalizeRejectionReason("   ", DEFAULT_BUSINESS_REJECTION)).toBe(
      DEFAULT_BUSINESS_REJECTION,
    );
    expect(normalizeRejectionReason(undefined, "پیش‌فرض")).toBe("پیش‌فرض");
    expect(normalizeRejectionReason(undefined, DEFAULT_POST_REJECTION)).toBe(
      DEFAULT_POST_REJECTION,
    );
  });
});
