import { Transform } from "class-transformer";
import { IsEmail, IsIn } from "class-validator";
import { AUTH_ROLES, type AuthRole } from "../auth.roles";

const normalizeEmail = (value: unknown): unknown =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

export class RequestEmailOtpDto {
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail({}, { message: "ایمیل معتبر نیست" })
  email!: string;

  @IsIn(AUTH_ROLES)
  role!: AuthRole;
}
