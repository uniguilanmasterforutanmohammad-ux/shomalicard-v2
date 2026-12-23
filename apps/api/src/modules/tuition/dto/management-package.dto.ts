import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateManagementPackageDto {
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
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateManagementPackageDto {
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
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
