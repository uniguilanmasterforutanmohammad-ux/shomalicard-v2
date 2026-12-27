import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from "class-validator";
import { PlatformAccountKind } from "../../../generated/prisma/client";

export class CreatePlatformAccountDto {
  @IsString()
  @MinLength(2, { message: "عنوان حساب باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsEnum(PlatformAccountKind)
  kind?: PlatformAccountKind;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  username?: string;

  /** Plain secret; encrypted at rest with the HKDF-derived vault key. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  secret?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsUrl({}, { message: "آدرس صفحهٔ حساب معتبر نیست" })
  url?: string;

  @IsOptional()
  @IsUrl({}, { message: "آدرس ورود معتبر نیست" })
  loginUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  usernameField?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  passwordField?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdatePlatformAccountDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "عنوان حساب باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsEnum(PlatformAccountKind)
  kind?: PlatformAccountKind;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  secret?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsUrl({}, { message: "آدرس صفحهٔ حساب معتبر نیست" })
  url?: string;

  @IsOptional()
  @IsUrl({}, { message: "آدرس ورود معتبر نیست" })
  loginUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  usernameField?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  passwordField?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class QueryPlatformAccountsDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsEnum(PlatformAccountKind)
  kind?: PlatformAccountKind;
}
