import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class UpdateStoreDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "نام فروشگاه باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  logoUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  address?: string;
}
