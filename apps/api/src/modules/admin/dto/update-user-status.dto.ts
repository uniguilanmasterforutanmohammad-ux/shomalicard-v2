import { IsIn } from "class-validator";

export const ADMIN_USER_STATUSES = ["ACTIVE", "SUSPENDED", "PENDING"] as const;
export type AdminUserStatus = (typeof ADMIN_USER_STATUSES)[number];

export class UpdateUserStatusDto {
  @IsIn(ADMIN_USER_STATUSES, { message: "وضعیت نامعتبر است" })
  status!: AdminUserStatus;
}
