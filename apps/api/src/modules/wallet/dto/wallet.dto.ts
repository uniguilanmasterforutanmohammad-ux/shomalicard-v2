import { Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

export class TopupDto {
  @Type(() => Number)
  @IsInt({ message: "مبلغ باید عدد صحیح باشد" })
  @Min(1000, { message: "مبلغ واریز نامعتبر است" })
  amount!: number;
}

export class AdminWalletAmountDto {
  @Type(() => Number)
  @IsInt({ message: "مبلغ باید عدد صحیح باشد" })
  @Min(1, { message: "مبلغ باید بزرگ‌تر از صفر باشد" })
  amount!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}

export class UpdateWalletStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class UpdateWalletSettingsDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minTopup?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxTopup?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxBalance?: number;
}

export class QueryWalletTransactionsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;

  @IsOptional()
  @IsIn([
    "TOPUP",
    "ADMIN_CREDIT",
    "ADMIN_DEBIT",
    "USAGE_CHARGE",
    "REFUND",
    "ADJUSTMENT",
  ])
  type?: string;
}

export class QueryAdminWalletsDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}
