import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { APPROVAL_ACTIONS, type ApprovalAction } from "../approvals";

export class UpdateApprovalDto {
  @IsIn(APPROVAL_ACTIONS, { message: "عملیات نامعتبر است" })
  action!: ApprovalAction;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  durationDays?: number;
}
