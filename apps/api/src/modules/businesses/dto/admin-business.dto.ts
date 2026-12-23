import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export const BUSINESS_STATUSES = [
  "PENDING",
  "ACTIVE",
  "REJECTED",
  "SUSPENDED",
] as const;
export type BusinessStatusInput = (typeof BUSINESS_STATUSES)[number];

export class UpdateBusinessStatusDto {
  @IsIn(BUSINESS_STATUSES, { message: "وضعیت نامعتبر است" })
  status!: BusinessStatusInput;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  rejectionReason?: string;
}
