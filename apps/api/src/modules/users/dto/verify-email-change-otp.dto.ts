import { Transform } from "class-transformer";
import { IsEmail, Matches } from "class-validator";

const normalizeEmail = (value: unknown): unknown =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

export class VerifyEmailChangeOtpDto {
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail({}, { message: "ایمیل معتبر نیست" })
  email!: string;

  @Matches(/^\d{5}$/, { message: "کد تأیید باید ۵ رقم باشد" })
  code!: string;
}
