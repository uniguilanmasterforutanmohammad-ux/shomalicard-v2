import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from "class-validator";

export class UpdateDeliverySettingDto {
  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ["http", "https"] }, {
    message: "آدرس پایه رهیاب نامعتبر است",
  })
  @MaxLength(200)
  baseUrl?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: "کلید API نامعتبر است" })
  @MaxLength(300)
  apiKey?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: "کلید امضا نامعتبر است" })
  @MaxLength(300)
  signingSecret?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: "کلید وبهوک نامعتبر است" })
  @MaxLength(300)
  webhookSecret?: string;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}
