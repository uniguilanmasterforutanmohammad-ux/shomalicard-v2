import { Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export const BANNER_AD_STATUSES = [
  "DRAFT",
  "PAID",
  "PENDING_REVIEW",
  "ACTIVE",
  "REJECTED",
  "EXPIRED",
  "CANCELED",
] as const;
export type BannerAdStatusInput = (typeof BANNER_AD_STATUSES)[number];

export const BANNER_AD_PAYMENT_METHODS = ["gateway", "wallet"] as const;
export type BannerAdPaymentMethod =
  (typeof BANNER_AD_PAYMENT_METHODS)[number];

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export class GenerateBannerAdDto {
  @IsString()
  @MinLength(2, { message: "عنوان بنر باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(80)
  title!: string;

  @IsString()
  @MinLength(2, { message: "موضوع تبلیغ باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(120)
  topic!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  slogan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  ctaLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  targetUrl?: string;

  @IsString()
  @Matches(COLOR_PATTERN, {
    message: "رنگ اصلی باید شش‌رقمی و مانند #0a66c2 باشد",
  })
  primaryColor!: string;

  @IsString()
  @Matches(COLOR_PATTERN, {
    message: "رنگ مکمل باید شش‌رقمی و مانند #eaf2ff باشد",
  })
  secondaryColor!: string;

  @IsOptional()
  @IsString()
  cityId?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsString()
  promptTemplateId!: string;
}

export class QuoteBannerAdDto extends GenerateBannerAdDto {}

export class UpdateBannerAdDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  topic?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  slogan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  ctaLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  targetUrl?: string;

  @IsOptional()
  @IsString()
  html?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN)
  primaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN)
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  cityId?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  promptTemplateId?: string;
}

export class PayBannerAdDto {
  @IsOptional()
  @IsIn(BANNER_AD_PAYMENT_METHODS)
  method?: BannerAdPaymentMethod;
}

export class AdminUpdateBannerAdDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  ctaLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  targetUrl?: string;

  @IsOptional()
  @IsString()
  html?: string;
}

export class ApproveBannerAdDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  durationDays?: number;
}

export class RejectBannerAdDto {
  @IsString()
  @MinLength(2, { message: "دلیل رد بنر را وارد کنید" })
  @MaxLength(500)
  reason!: string;
}

export class UpdateBannerAdSettingsDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  price?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  durationDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  insertEvery?: number;
}

export class CreateBannerPromptDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsString()
  @MinLength(20, { message: "متن پرامپت باید حداقل ۲۰ کاراکتر باشد" })
  @MaxLength(6000)
  promptTemplate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  sampleImageUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN)
  defaultPrimaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN)
  defaultSecondaryColor?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateBannerPromptDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(6000)
  promptTemplate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  sampleImageUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN)
  defaultPrimaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(COLOR_PATTERN)
  defaultSecondaryColor?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class QueryAdminBannerAdsDto {
  @IsOptional()
  @IsIn(BANNER_AD_STATUSES)
  status?: BannerAdStatusInput;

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

export class RecordBannerAdClickDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  path?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  citySlug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  categorySlug?: string;
}
