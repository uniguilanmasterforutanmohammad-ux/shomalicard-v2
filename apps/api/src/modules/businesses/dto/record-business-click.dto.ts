import { IsOptional, IsString, MaxLength } from "class-validator";

export class RecordBusinessClickDto {
  @IsOptional()
  @IsString()
  boostId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  source?: string;
}
