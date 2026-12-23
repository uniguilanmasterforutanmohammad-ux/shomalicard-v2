export const AUTH_ROLES = ["USER", "BUSINESS", "ADMIN"] as const;

export type AuthRole = (typeof AUTH_ROLES)[number];
