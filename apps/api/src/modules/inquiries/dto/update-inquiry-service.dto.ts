import { IsBoolean, IsInt, IsOptional, Min } from "class-validator";

export class UpdateInquiryServiceDto {
  @IsOptional()
  @IsInt({ message: "قیمت باید عدد باشد" })
  @Min(0, { message: "قیمت نمی‌تواند منفی باشد" })
  price?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
