import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export const BOOST_PAYMENT_METHODS = ["gateway", "wallet"] as const;
export type BoostPaymentMethod = (typeof BOOST_PAYMENT_METHODS)[number];

export class PurchaseBoostDto {
  @IsOptional()
  @IsIn(BOOST_PAYMENT_METHODS)
  method?: BoostPaymentMethod;

  @IsOptional()
  @IsBoolean()
  confirmSchedule?: boolean;
}

export class UpdateBoostPackageDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "نام بسته باید حداقل ۲ کاراکتر باشد" })
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  price?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationDays?: number;

  @IsOptional()
  @IsBoolean()
  isOneTime?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxSlots?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  insertEvery?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  features?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  rules?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
