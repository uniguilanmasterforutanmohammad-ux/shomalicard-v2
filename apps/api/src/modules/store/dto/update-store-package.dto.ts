import {
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class UpdateStorePackageDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "نام بسته باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z0-9-]+$/, {
    message: "نامک فقط می‌تواند شامل حروف انگلیسی کوچک، عدد و خط تیره باشد",
  })
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationDays?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  discount3Months?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  discount6Months?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  discount12Months?: number;

  @IsOptional()
  @IsBoolean()
  payPerUseEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  payPerUseMarkupPercent?: number;

  @IsOptional()
  @IsObject()
  displayRestrictions?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @IsOptional()
  @IsBoolean()
  postingEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
