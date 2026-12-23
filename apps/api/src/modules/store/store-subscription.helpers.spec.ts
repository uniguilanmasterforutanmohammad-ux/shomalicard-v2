/// <reference types="jest" />

import { StoreSubscriptionStatus } from "../../generated/prisma/client";
import {
  calculateSubscriptionExpiry,
  isSubscriptionActive,
  subscriptionAction,
} from "./store-subscription.helpers";

describe("isSubscriptionActive", () => {
  it("rejects expired subscriptions", () => {
    const now = new Date("2026-01-10T00:00:00.000Z");
    expect(
      isSubscriptionActive(
        {
          status: StoreSubscriptionStatus.ACTIVE,
          expiresAt: new Date("2026-01-09T00:00:00.000Z"),
        },
        now,
      ),
    ).toBe(false);
  });

  it("accepts a subscription without an expiry date", () => {
    expect(
      isSubscriptionActive({
        status: StoreSubscriptionStatus.ACTIVE,
        expiresAt: null,
      }),
    ).toBe(true);
  });
});

describe("calculateSubscriptionExpiry", () => {
  const now = new Date("2026-01-10T00:00:00.000Z");

  it("extends an active renewal from the current expiry", () => {
    expect(
      calculateSubscriptionExpiry(
        {
          packageId: "pro",
          expiresAt: new Date("2026-01-20T00:00:00.000Z"),
        },
        "pro",
        30,
        now,
      ).toISOString(),
    ).toBe("2026-02-19T00:00:00.000Z");
  });

  it("starts a fresh window when upgrading to another package", () => {
    expect(
      calculateSubscriptionExpiry(
        {
          packageId: "free",
          expiresAt: null,
        },
        "pro",
        30,
        now,
      ).toISOString(),
    ).toBe("2026-02-09T00:00:00.000Z");
  });
});

describe("subscriptionAction", () => {
  it("distinguishes start, renew, upgrade and change", () => {
    expect(subscriptionAction(null, { id: "free", price: 0 })).toBe("start");
    expect(
      subscriptionAction(
        { packageId: "free", price: 0 },
        { id: "free", price: 0 },
      ),
    ).toBe("renew");
    expect(
      subscriptionAction(
        { packageId: "free", price: 0 },
        { id: "pro", price: 199000 },
      ),
    ).toBe("upgrade");
    expect(
      subscriptionAction(
        { packageId: "pro", price: 199000 },
        { id: "free", price: 0 },
      ),
    ).toBe("change");
  });
});
