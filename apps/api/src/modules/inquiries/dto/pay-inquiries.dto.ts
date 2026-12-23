import { IsIn, IsOptional } from "class-validator";

export class PayInquiriesDto {
  @IsOptional()
  @IsIn(["wallet", "gateway"])
  method?: "wallet" | "gateway";
}
