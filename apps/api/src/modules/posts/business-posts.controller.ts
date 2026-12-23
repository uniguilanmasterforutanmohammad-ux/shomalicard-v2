import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PostsService } from "./posts.service";
import { CreatePostDto } from "./dto/create-post.dto";
import { UpdatePostDto } from "./dto/update-post.dto";
import {
  ModeratePostCommentDto,
  QueryAdminPostCommentsDto,
} from "./dto/admin-post.dto";

class QueryBusinessPostsDto {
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
}

@UseGuards(JwtAuthGuard)
@Controller("businesses/mine/:businessId/posts")
export class BusinessPostsController {
  constructor(private readonly posts: PostsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Query() query: QueryBusinessPostsDto,
  ) {
    return this.posts.listForBusiness(user.sub, businessId, query);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Body() dto: CreatePostDto,
  ) {
    return this.posts.createForBusiness(user.sub, businessId, dto);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
    @Body() dto: UpdatePostDto,
  ) {
    return this.posts.updateForBusiness(user.sub, businessId, id, dto);
  }

  @Delete(":id")
  remove(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("id") id: string,
  ) {
    return this.posts.removeForBusiness(user.sub, businessId, id);
  }

  @Get("comments")
  comments(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Query() query: QueryAdminPostCommentsDto,
  ) {
    return this.posts.listCommentsForBusiness(user.sub, businessId, query);
  }

  @Patch("comments/:commentId")
  moderateComment(
    @CurrentUser() user: AuthUser,
    @Param("businessId") businessId: string,
    @Param("commentId") commentId: string,
    @Body() dto: ModeratePostCommentDto,
  ) {
    return this.posts.moderateCommentForBusiness(
      user.sub,
      businessId,
      commentId,
      dto,
    );
  }
}
