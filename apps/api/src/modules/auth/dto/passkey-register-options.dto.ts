import { IsString, Length, Matches } from "class-validator";

export class PasskeyRegisterOptionsDto {
  @IsString()
  @Length(1, 100)
  attemptId!: string;

  @Matches(/^\d{5}$/, { message: "کد تأیید باید ۵ رقم باشد" })
  code!: string;
}
