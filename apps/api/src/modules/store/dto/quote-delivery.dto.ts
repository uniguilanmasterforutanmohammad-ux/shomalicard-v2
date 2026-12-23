import { Type } from "class-transformer";
import { IsIn, IsNumber, IsUUID, Max, Min } from "class-validator";

export const VEHICLE_TYPES = ["MOTORCYCLE", "VAN"] as const;
export type VehicleTypeInput = (typeof VEHICLE_TYPES)[number];

export class QuoteDeliveryDto {
  @IsUUID(undefined, { message: "شهر رهیاب نامعتبر است" })
  cityId!: string;

  @IsIn(VEHICLE_TYPES, { message: "نوع وسیله نامعتبر است" })
  vehicleType!: VehicleTypeInput;

  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  pickupLat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  pickupLng!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  dropoffLat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  dropoffLng!: number;
}
