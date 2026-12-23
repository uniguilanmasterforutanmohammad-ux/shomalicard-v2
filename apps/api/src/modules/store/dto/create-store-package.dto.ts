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

export class CreateStorePackageDto {
  @IsString()
  @MinLength(2, { message: "نام بسته باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(80)
  name!: string;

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

  @IsInt({ message: "قیمت باید عدد باشد" })
  @Min(0, { message: "قیمت نمی‌تواند منفی باشد" })
  price!: number;

  @IsInt({ message: "مدت اعتبار باید عدد باشد" })
  @Min(1, { message: "مدت اعتبار باید حداقل ۱ روز باشد" })
  durationDays!: number;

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
