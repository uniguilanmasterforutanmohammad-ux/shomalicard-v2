import { Transform } from "class-transformer";
import { IsString, Matches } from "class-validator";
import {
  NATIONAL_ID_MESSAGE,
  NATIONAL_ID_PATTERN,
  normalizeNationalId,
} from "../../../common/utils/national-id";

export class AddIdentityDto {
  @Transform(({ value }) => normalizeNationalId(value) ?? value)
  @Matches(NATIONAL_ID_PATTERN, { message: NATIONAL_ID_MESSAGE })
  nationalCode!: string;

  @IsString()
  @Matches(/^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/, {
    message: "تاریخ تولد را به شکل 1370/01/01 وارد کنید",
  })
  birthDate!: string;
}
