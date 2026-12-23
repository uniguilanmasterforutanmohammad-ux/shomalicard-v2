import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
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

  @IsString({ message: "انتخاب شهر الزامی است" })
  cityId!: string;

  @IsString({ message: "انتخاب دسته‌بندی الزامی است" })
  categoryId!: string;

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
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto;
}
