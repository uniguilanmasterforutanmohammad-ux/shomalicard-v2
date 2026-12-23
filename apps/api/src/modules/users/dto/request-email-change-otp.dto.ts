import { Transform } from "class-transformer";
import { IsEmail } from "class-validator";

const normalizeEmail = (value: unknown): unknown =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

export class RequestEmailChangeOtpDto {
  @Transform(({ value }) => normalizeEmail(value))
  @IsEmail({}, { message: "ایمیل معتبر نیست" })
  email!: string;
}
