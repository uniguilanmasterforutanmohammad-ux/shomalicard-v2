import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export const ORDER_STATUSES = [
  "PENDING",
  "PAID",
  "SHIPPED",
  "DELIVERED",
  "CANCELED",
] as const;
export type OrderStatusInput = (typeof ORDER_STATUSES)[number];

export class UpdateOrderStatusDto {
  @IsIn(ORDER_STATUSES, { message: "وضعیت سفارش نامعتبر است" })
  status!: OrderStatusInput;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  carrier?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  trackingCode?: string;
}
