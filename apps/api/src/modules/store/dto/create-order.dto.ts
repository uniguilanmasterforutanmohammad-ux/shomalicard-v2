import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

export class CreateOrderItemDto {
  @IsString()
  productId!: string;

  @IsInt({ message: "تعداد باید عدد باشد" })
  @Min(1, { message: "تعداد باید حداقل ۱ باشد" })
  quantity!: number;
}

export class CreateOrderDto {
  @IsString()
  @MinLength(2, { message: "نام مشتری الزامی است" })
  @MaxLength(120)
  customerName!: string;

  @IsString()
  @MinLength(8, { message: "شماره تماس مشتری الزامی است" })
  @MaxLength(20)
  customerPhone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  customerAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  @IsOptional()
  @IsIn(["SELF", "RAHYAB"], { message: "روش ارسال نامعتبر است" })
  deliveryMode?: "SELF" | "RAHYAB";

  @IsArray()
  @ArrayMinSize(1, { message: "سفارش باید حداقل یک محصول داشته باشد" })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}
