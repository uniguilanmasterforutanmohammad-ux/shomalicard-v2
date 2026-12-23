/// <reference types="jest" />

import {
  ALL_BUSINESS_ADMIN_PERMISSIONS,
  hasBusinessPermission,
  isBusinessAdminIdentityReady,
} from "./business-access.helpers";

describe("hasBusinessPermission", () => {
  it("allows only explicitly granted permissions", () => {
    expect(
      hasBusinessPermission(["POSTS_MANAGE"], "POSTS_MANAGE"),
    ).toBe(true);
    expect(
      hasBusinessPermission(["POSTS_MANAGE"], "BOOSTS_MANAGE"),
    ).toBe(false);
  });

  it("keeps the owner permission catalog complete", () => {
    expect(ALL_BUSINESS_ADMIN_PERMISSIONS).toContain("ADMINS_MANAGE");
    expect(ALL_BUSINESS_ADMIN_PERMISSIONS).toContain("POSTS_MANAGE");
  });
});

describe("isBusinessAdminIdentityReady", () => {
  const admin = {
    nationalId: "0012345678",
    phone: "09123456789",
  };

  it("requires verified identity, matching national ID and linked phone", () => {
    expect(
      isBusinessAdminIdentityReady({
        user: {
          nationalId: admin.nationalId,
          identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
        },
        admin,
        verifiedPhones: [admin.phone],
      }),
    ).toBe(true);
    expect(
      isBusinessAdminIdentityReady({
        user: {
          nationalId: admin.nationalId,
          identityVerifiedAt: null,
        },
        admin,
        verifiedPhones: [admin.phone],
      }),
    ).toBe(false);
    expect(
      isBusinessAdminIdentityReady({
        user: {
          nationalId: "0012345679",
          identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
        },
        admin,
        verifiedPhones: [admin.phone],
      }),
    ).toBe(false);
    expect(
      isBusinessAdminIdentityReady({
        user: {
          nationalId: admin.nationalId,
          identityVerifiedAt: new Date("2026-01-01T00:00:00Z"),
        },
        admin,
        verifiedPhones: [],
      }),
    ).toBe(false);
  });
});
