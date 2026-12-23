import { Transform } from "class-transformer";
import { IsIn, IsOptional, Matches } from "class-validator";
import {
  IRAN_MOBILE_MESSAGE,
  IRAN_MOBILE_PATTERN,
  normalizeIranMobile,
} from "../../../common/utils/phone";
import { AUTH_ROLES, type AuthRole } from "../auth.roles";

export class RequestOtpDto {
  @Transform(({ value }) => normalizeIranMobile(value) ?? value)
  @Matches(IRAN_MOBILE_PATTERN, { message: IRAN_MOBILE_MESSAGE })
  phone!: string;

  @IsIn(AUTH_ROLES)
  role!: AuthRole;

  @IsOptional()
  @IsIn(["bale", "sms"])
  channel?: "bale" | "sms";
}
