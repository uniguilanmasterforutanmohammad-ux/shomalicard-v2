import { IsString, MaxLength } from "class-validator";

export class CreatePostCommentDto {
  @IsString()
  @MaxLength(1000)
  body!: string;
}
