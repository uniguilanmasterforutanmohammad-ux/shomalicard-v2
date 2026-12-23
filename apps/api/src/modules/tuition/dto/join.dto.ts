import { Transform } from "class-transformer";
import { IsIn, IsOptional, Matches, MaxLength, MinLength } from "class-validator";
import {
  NATIONAL_ID_MESSAGE,
  NATIONAL_ID_PATTERN,
  normalizeNationalId,
} from "../../../common/utils/national-id";
import {
  IRAN_MOBILE_MESSAGE,
  IRAN_MOBILE_PATTERN,
  normalizeIranMobile,
} from "../../../common/utils/phone";

const normalizePhone = (value: unknown): unknown =>
  normalizeIranMobile(value) ?? value;

export class JoinRequestDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @MinLength(2, { message: "نام و نام خانوادگی الزامی است" })
  @MaxLength(80)
  fullName!: string;

  @Transform(({ value }) => normalizeNationalId(value) ?? value)
  @Matches(NATIONAL_ID_PATTERN, { message: NATIONAL_ID_MESSAGE })
  nationalId!: string;

  @Transform(({ value }) => normalizePhone(value))
  @Matches(IRAN_MOBILE_PATTERN, { message: IRAN_MOBILE_MESSAGE })
  phone!: string;

  @IsOptional()
  @IsIn(["bale", "sms"])
  channel?: "bale" | "sms";
}

export class JoinVerifyDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @MinLength(2, { message: "نام و نام خانوادگی الزامی است" })
  @MaxLength(80)
  fullName!: string;

  @Transform(({ value }) => normalizeNationalId(value) ?? value)
  @Matches(NATIONAL_ID_PATTERN, { message: NATIONAL_ID_MESSAGE })
  nationalId!: string;

  @Transform(({ value }) => normalizePhone(value))
  @Matches(IRAN_MOBILE_PATTERN, { message: IRAN_MOBILE_MESSAGE })
  phone!: string;

  @Matches(/^\d{5}$/, { message: "کد تأیید باید ۵ رقم باشد" })
  code!: string;
}
