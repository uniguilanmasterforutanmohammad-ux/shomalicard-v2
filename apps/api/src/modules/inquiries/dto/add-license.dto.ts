import { IsString, MaxLength, MinLength } from "class-validator";

export class AddLicenseDto {
  @IsString()
  @MinLength(3, { message: "کد رهگیری مجوز معتبر نیست" })
  @MaxLength(80)
  trackingCode!: string;
}
