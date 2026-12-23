import { IsIn } from "class-validator";

export const BUSINESS_REPORT_STATUSES = [
  "OPEN",
  "RESOLVED",
  "DISMISSED",
] as const;

export type BusinessReportStatusInput =
  (typeof BUSINESS_REPORT_STATUSES)[number];

export class UpdateBusinessReportDto {
  @IsIn(BUSINESS_REPORT_STATUSES)
  status!: BusinessReportStatusInput;
}
