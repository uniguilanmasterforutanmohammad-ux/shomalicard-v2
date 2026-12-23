import { IsBoolean, IsInt, IsOptional, Max, Min } from "class-validator";

export class UpdatePostSettingsDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  autoApprove?: boolean;

  @IsOptional()
  @IsBoolean()
  allowImages?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  maxImages?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10240)
  maxImageSizeKb?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10000)
  maxContentLength?: number;

  @IsOptional()
  @IsBoolean()
  allowComments?: boolean;

  @IsOptional()
  @IsBoolean()
  allowShares?: boolean;
}
