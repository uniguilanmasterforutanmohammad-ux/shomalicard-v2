import { IsOptional, IsString, MaxLength } from "class-validator";

export class CancelShipmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
