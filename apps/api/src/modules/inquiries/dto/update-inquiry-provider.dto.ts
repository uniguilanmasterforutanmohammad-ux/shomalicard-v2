import { IsBoolean, IsInt, IsOptional, Min } from "class-validator";

export class UpdateInquiryProviderDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
