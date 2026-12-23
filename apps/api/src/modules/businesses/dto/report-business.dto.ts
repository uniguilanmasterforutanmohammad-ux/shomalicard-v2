import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class CreateBusinessReportDto {
  @IsString()
  @IsNotEmpty({ message: "دلیل گزارش را وارد کنید" })
  @MaxLength(120)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  details?: string;
}
