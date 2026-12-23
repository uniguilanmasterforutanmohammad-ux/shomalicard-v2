import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export const FEED_TABS = ["all", "following"] as const;

export class QueryFeedDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize: number = 10;

  @IsOptional()
  @IsIn(FEED_TABS)
  tab?: (typeof FEED_TABS)[number];

  @IsOptional()
  @IsString()
  businessId?: string;

  @IsOptional()
  @IsString()
  business?: string;
}
