import type { BusinessAdminPermission } from "../../generated/prisma/client";

export const ALL_BUSINESS_ADMIN_PERMISSIONS: BusinessAdminPermission[] = [
  "BUSINESS_EDIT",
  "POSTS_MANAGE",
  "POSTS_MODERATE",
  "BOOSTS_MANAGE",
  "BANNER_ADS_MANAGE",
  "SUBSCRIPTION_MANAGE",
  "TUITION_MANAGE",
  "ADMINS_MANAGE",
];

export function hasBusinessPermission(
  permissions: readonly BusinessAdminPermission[],
  permission: BusinessAdminPermission,
): boolean {
  return permissions.includes(permission);
}

export function isBusinessAdminIdentityReady(input: {
  user:
    | {
        nationalId: string | null;
        identityVerifiedAt: Date | null;
      }
    | null;
  admin: {
    nationalId: string;
    phone: string;
  };
  verifiedPhones: readonly string[];
}): boolean {
  if (!input.user?.identityVerifiedAt) {
    return false;
  }
  if (input.user.nationalId !== input.admin.nationalId) {
    return false;
  }
  return input.verifiedPhones.includes(input.admin.phone);
}
