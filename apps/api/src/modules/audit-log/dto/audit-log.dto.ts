import { Type } from "class-transformer";
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export const AUDIT_LOG_CATEGORIES = [
  "AUTH",
  "USER",
  "WALLET",
  "PAYMENT",
  "INQUIRY",
  "BUSINESS",
  "NOTIFICATION",
  "ADMIN",
  "REQUEST",
  "SYSTEM",
] as const;

export class QueryAuditLogDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  actorId?: string;

  @IsOptional()
  @IsIn(AUDIT_LOG_CATEGORIES)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  action?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class UpdateAuditLogSettingsDto {
  @Type(() => Number)
  @IsInt({ message: "مدت نگهداری باید عدد صحیح باشد" })
  @Min(1, { message: "مدت نگهداری باید حداقل ۱ ماه باشد" })
  @Max(120, { message: "مدت نگهداری نمی‌تواند بیشتر از ۱۲۰ ماه باشد" })
  retentionMonths!: number;
}
