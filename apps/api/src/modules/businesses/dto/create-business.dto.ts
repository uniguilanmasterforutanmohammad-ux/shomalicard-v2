import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  MinLength,
  Min,
  ValidateNested,
} from "class-validator";
import { SocialLinksDto } from "./social-links.dto";

export class CreateBusinessDto {
  @IsString()
  @MinLength(2, { message: "نام کسب‌وکار باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(120)
  name!: string;

  @IsString()
  @MinLength(2, { message: "نام مدیر (به مدیریت) الزامی است" })
  @MaxLength(120)
  managerName!: string;

  @IsOptional()
  @IsString()
  cityId?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  /** Free-text city to request when it is not in the list yet. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  requestedCityName?: string;

  /** Free-text category to request when it is not in the list yet. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  requestedCategoryName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(20, { each: true })
  phones?: string[];

  @IsOptional()
  @IsBoolean()
  attachLicense?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsUrl({}, { message: "آدرس کاور معتبر نیست" })
  coverUrl?: string;

  @IsOptional()
  @IsUrl({}, { message: "آدرس لوگو معتبر نیست" })
  logoUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto;
}
