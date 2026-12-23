import { Transform } from "class-transformer";
import { IsEmail, IsIn, Matches } from "class-validator";
import { AUTH_ROLES, type AuthRole } from "../auth.roles";

const normalizeEmail = (value: unknown): unknown =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

export class VerifyEmailOtpDto {
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail({}, { message: "ایمیل معتبر نیست" })
  email!: string;

  @Matches(/^\d{5}$/, { message: "کد تأیید باید ۵ رقم باشد" })
  code!: string;

  @IsIn(AUTH_ROLES)
  role!: AuthRole;
}
