import { Type } from "class-transformer";
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { AUDIT_LOG_CATEGORIES } from "../audit-log.catalog";

export const AUDIT_LOG_CATEGORY_KEYS = AUDIT_LOG_CATEGORIES.map(
  (item) => item.key,
);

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
  @IsIn(AUDIT_LOG_CATEGORY_KEYS)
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
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "مدت نگهداری باید عدد صحیح باشد" })
  @Min(1, { message: "مدت نگهداری باید حداقل ۱ ماه باشد" })
  @Max(120, { message: "مدت نگهداری نمی‌تواند بیشتر از ۱۲۰ ماه باشد" })
  retentionMonths?: number;

  @IsOptional()
  @IsArray()
  @IsIn(AUDIT_LOG_CATEGORY_KEYS, {
    each: true,
    message: "دستهٔ نامعتبر است",
  })
  disabledCategories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  disabledActions?: string[];
}
