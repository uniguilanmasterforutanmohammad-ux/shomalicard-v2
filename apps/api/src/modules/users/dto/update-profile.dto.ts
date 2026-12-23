import { Transform } from "class-transformer";
import { IsOptional, IsString, IsUrl, Matches, MinLength } from "class-validator";
import {
  NATIONAL_ID_MESSAGE,
  NATIONAL_ID_PATTERN,
  normalizeNationalId,
} from "../../../common/utils/national-id";
import {
  IRAN_MOBILE_MESSAGE,
  IRAN_MOBILE_PATTERN,
} from "../../../common/utils/phone";

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(3, { message: "نام کامل باید حداقل ۳ کاراکتر باشد" })
  fullName?: string;

  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsString()
  birthDate?: string;

  @IsOptional()
  @Matches(IRAN_MOBILE_PATTERN, { message: IRAN_MOBILE_MESSAGE })
  phone?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeNationalId(value) ?? value)
  @Matches(NATIONAL_ID_PATTERN, { message: NATIONAL_ID_MESSAGE })
  nationalId?: string;

  @IsOptional()
  @IsUrl({}, { message: "آدرس تصویر معتبر نیست" })
  avatarUrl?: string;
}
