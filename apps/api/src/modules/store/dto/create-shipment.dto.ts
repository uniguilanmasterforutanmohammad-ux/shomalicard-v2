import { Type } from "class-transformer";
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { VEHICLE_TYPES, type VehicleTypeInput } from "./quote-delivery.dto";

export const PAYMENT_METHODS = ["CASH", "ONLINE", "BUSINESS_CREDIT"] as const;
export type PaymentMethodInput = (typeof PAYMENT_METHODS)[number];

export class ShipmentAddressDto {
  @IsString()
  @MinLength(5, { message: "آدرس مبدأ/مقصد الزامی است" })
  @MaxLength(400)
  address!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  contactName?: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  contactPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class CreateShipmentDto {
  @IsUUID(undefined, { message: "شهر رهیاب نامعتبر است" })
  cityId!: string;

  @IsIn(VEHICLE_TYPES, { message: "نوع وسیله نامعتبر است" })
  vehicleType!: VehicleTypeInput;

  @ValidateNested()
  @Type(() => ShipmentAddressDto)
  pickup!: ShipmentAddressDto;

  @ValidateNested()
  @Type(() => ShipmentAddressDto)
  dropoff!: ShipmentAddressDto;

  @IsString()
  @MinLength(2, { message: "توضیح بسته الزامی است" })
  @MaxLength(500)
  packageDescription!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  @Max(500)
  packageWeightKg?: number;

  @IsOptional()
  @IsIn(PAYMENT_METHODS, { message: "روش پرداخت نامعتبر است" })
  paymentMethod?: PaymentMethodInput;
}
