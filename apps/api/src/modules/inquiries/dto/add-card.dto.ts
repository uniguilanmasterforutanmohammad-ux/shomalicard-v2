import { Transform } from "class-transformer";
import { Matches } from "class-validator";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normalizeCard(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }
  return value
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/\D/g, "");
}

export class AddCardDto {
  @Transform(({ value }) => normalizeCard(value))
  @Matches(/^\d{16}$/, { message: "شماره کارت باید ۱۶ رقم باشد" })
  cardNumber!: string;
}
