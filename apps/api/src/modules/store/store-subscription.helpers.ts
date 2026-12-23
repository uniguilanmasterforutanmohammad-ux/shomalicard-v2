import { StoreSubscriptionStatus } from "../../generated/prisma/client";

export const DAY_MS = 24 * 60 * 60 * 1000;

export function isSubscriptionActive(
  subscription: {
    status: StoreSubscriptionStatus;
    expiresAt: Date | null;
  },
  now = new Date(),
): boolean {
  return (
    subscription.status === StoreSubscriptionStatus.ACTIVE &&
    (!subscription.expiresAt || subscription.expiresAt > now)
  );
}

export function calculateSubscriptionExpiry(
  existing: { packageId: string; expiresAt: Date | null } | null,
  packageId: string,
  durationDays: number,
  now = new Date(),
): Date {
  if (existing && existing.packageId === packageId && existing.expiresAt) {
    const base = existing.expiresAt > now ? existing.expiresAt : now;
    return new Date(base.getTime() + durationDays * DAY_MS);
  }
  return new Date(now.getTime() + durationDays * DAY_MS);
}

export type SubscriptionAction = "start" | "renew" | "upgrade" | "change";

export function subscriptionAction(
  current: { packageId: string; price: number } | null,
  target: { id: string; price: number },
): SubscriptionAction {
  if (!current) {
    return "start";
  }
  if (current.packageId === target.id) {
    return "renew";
  }
  return target.price > current.price ? "upgrade" : "change";
}
