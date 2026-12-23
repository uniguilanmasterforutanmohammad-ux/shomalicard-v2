import { IsInt, IsOptional, IsString, MaxLength } from "class-validator";

export class AdjustStockDto {
  @IsInt({ message: "تغییر موجودی باید عدد باشد" })
  delta!: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
