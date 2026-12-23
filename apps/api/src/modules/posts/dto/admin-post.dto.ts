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

export const POST_REVIEW_ACTIONS = ["approve", "reject"] as const;
export type PostReviewAction = (typeof POST_REVIEW_ACTIONS)[number];

export class ReviewPostDto {
  @IsIn(POST_REVIEW_ACTIONS)
  action!: PostReviewAction;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export const COMMENT_MODERATION_STATUSES = ["VISIBLE", "HIDDEN"] as const;

export class ModeratePostCommentDto {
  @IsIn(COMMENT_MODERATION_STATUSES)
  status!: (typeof COMMENT_MODERATION_STATUSES)[number];
}

export class QueryAdminPostsDto {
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
  pageSize: number = 20;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  businessId?: string;
}

export class QueryAdminPostCommentsDto {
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
  pageSize: number = 20;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
