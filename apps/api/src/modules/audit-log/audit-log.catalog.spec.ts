/// <reference types="jest" />

import {
  describeHttpRequest,
  findAuditAction,
  isActionDisabled,
} from "./audit-log.catalog";

describe("audit-log catalog", () => {
  it("builds a Persian one-line description for requests", () => {
    expect(describeHttpRequest("GET", "/api/me/notifications", 200)).toBe(
      "دریافت اعلان‌های کاربر (پاسخ 200)",
    );
    expect(describeHttpRequest("DELETE", "/api/admin/users/1", 200)).toBe(
      "حذف پنل مدیریت (پاسخ 200)",
    );
  });

  it("matches dynamic inquiry actions to their group", () => {
    expect(findAuditAction("inquiry.identity.success")?.key).toBe(
      "inquiry.identity",
    );
  });

  it("treats a disabled group as disabling its children", () => {
    expect(isActionDisabled(["inquiry.identity"], "inquiry.identity.success")).toBe(
      true,
    );
    expect(isActionDisabled(["inquiry.identity"], "wallet.transfer")).toBe(
      false,
    );
  });
});
