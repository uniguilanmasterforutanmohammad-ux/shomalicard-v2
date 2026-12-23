import { Transform, Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import {
  NATIONAL_ID_MESSAGE,
  NATIONAL_ID_PATTERN,
  normalizeNationalId,
} from "../../../common/utils/national-id";
import {
  IRAN_MOBILE_MESSAGE,
  IRAN_MOBILE_PATTERN,
  normalizeIranMobile,
} from "../../../common/utils/phone";

const normalizePhone = (value: unknown): unknown =>
  normalizeIranMobile(value) ?? value;

export const TUITION_PAYMENT_STATUSES = ["PENDING", "PAID", "CANCELED"] as const;
export const TUITION_PAYMENT_METHODS = ["CARD", "CASH", "ONLINE"] as const;
export const MEMBERSHIP_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export class UpdateTuitionSettingsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "مبلغ شهریه باید عدد باشد" })
  @Min(0)
  @Max(1_000_000_000)
  monthlyAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "روز سررسید باید عدد باشد" })
  @Min(1)
  @Max(31)
  dueDay?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}

export class UpsertBankCardDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(60)
  bankName!: string;

  @Transform(({ value }) =>
    typeof value === "string"
      ? value
          .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
          .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
          .replace(/[\s-]/g, "")
      : value,
  )
  @Matches(/^\d{16}$/, { message: "شماره کارت باید ۱۶ رقم باشد" })
  cardNumber!: string;

  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(80)
  accountHolder!: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.replace(/[\s-]/g, "").toUpperCase() : value,
  )
  @Matches(/^IR\d{24}$/, { message: "شماره شبا معتبر نیست (IR + ۲۴ رقم)" })
  iban?: string;
}

export class CreateMemberDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(80)
  fullName!: string;

  @Transform(({ value }) => normalizeNationalId(value) ?? value)
  @Matches(NATIONAL_ID_PATTERN, { message: NATIONAL_ID_MESSAGE })
  nationalId!: string;

  @Transform(({ value }) => normalizePhone(value))
  @Matches(IRAN_MOBILE_PATTERN, { message: IRAN_MOBILE_MESSAGE })
  phone!: string;
}

export class UpdateMemberDto {
  @IsOptional()
  @IsIn(MEMBERSHIP_STATUSES)
  status?: (typeof MEMBERSHIP_STATUSES)[number];
}

export class CreatePaymentDto {
  @IsString()
  memberId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1400)
  @Max(2200)
  periodYear!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  periodMonth!: number;

  @Type(() => Number)
  @IsInt({ message: "مبلغ باید عدد باشد" })
  @Min(0)
  @Max(1_000_000_000)
  amount!: number;

  @IsOptional()
  @IsIn(TUITION_PAYMENT_STATUSES)
  status?: (typeof TUITION_PAYMENT_STATUSES)[number];

  @IsOptional()
  @IsIn(TUITION_PAYMENT_METHODS)
  method?: (typeof TUITION_PAYMENT_METHODS)[number];

  @IsOptional()
  @IsString()
  paidAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class UpdatePaymentDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  amount?: number;

  @IsOptional()
  @IsIn(TUITION_PAYMENT_STATUSES)
  status?: (typeof TUITION_PAYMENT_STATUSES)[number];

  @IsOptional()
  @IsIn(TUITION_PAYMENT_METHODS)
  method?: (typeof TUITION_PAYMENT_METHODS)[number];

  @IsOptional()
  @IsString()
  paidAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class QueryPaymentsDto {
  @IsOptional()
  @IsString()
  memberId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1400)
  @Max(2200)
  year?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @IsOptional()
  @IsIn(TUITION_PAYMENT_STATUSES)
  status?: (typeof TUITION_PAYMENT_STATUSES)[number];
}
