import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateAiModelDto {
  @IsOptional()
  @IsIn(["CHABOKAN"])
  provider?: "CHABOKAN";

  @IsString()
  @MinLength(2, { message: "شناسه مدل باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(160)
  modelId!: string;

  @IsString()
  @MinLength(2, { message: "نام نمایشی باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(120)
  displayName!: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(300)
  baseUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateAiModelDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  modelId?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(300)
  baseUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
