import { IsOptional, IsUrl, MaxLength } from "class-validator";

const URL_OPTIONS = { require_protocol: true };
const URL_MESSAGE = "لینک باید با http:// یا https:// شروع شود";

export class SocialLinksDto {
  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  instagram?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  telegram?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  whatsapp?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  linkedin?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  youtube?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  aparat?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  eitaa?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  bale?: string;

  @IsOptional()
  @IsUrl(URL_OPTIONS, { message: URL_MESSAGE })
  @MaxLength(300)
  website?: string;
}
