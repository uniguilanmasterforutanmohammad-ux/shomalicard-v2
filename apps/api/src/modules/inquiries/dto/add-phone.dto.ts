import { Transform } from "class-transformer";
import { Matches } from "class-validator";
import {
  IRAN_MOBILE_MESSAGE,
  IRAN_MOBILE_PATTERN,
  normalizeIranMobile,
} from "../../../common/utils/phone";

export class AddPhoneDto {
  @Transform(({ value }) => normalizeIranMobile(value) ?? value)
  @Matches(IRAN_MOBILE_PATTERN, { message: IRAN_MOBILE_MESSAGE })
  phone!: string;
}
