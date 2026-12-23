import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateProductDto {
  @IsString()
  @MinLength(2, { message: "نام محصول باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @IsInt({ message: "قیمت باید عدد باشد" })
  @Min(0, { message: "قیمت نمی‌تواند منفی باشد" })
  price!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  compareAtPrice?: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  sku?: string;

  @IsOptional()
  @IsInt()
  @Min(0, { message: "موجودی نمی‌تواند منفی باشد" })
  stock?: number;

  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true, message: "آدرس تصویر معتبر نیست" })
  images?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
