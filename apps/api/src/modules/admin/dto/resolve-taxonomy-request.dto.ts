import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export class ResolveTaxonomyRequestDto {
  @IsIn(["approve", "reject"], { message: "اقدام نامعتبر است" })
  action!: "approve" | "reject";

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}
