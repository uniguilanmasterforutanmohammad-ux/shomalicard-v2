import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { PostsService } from "./posts.service";
import { QueryFeedDto } from "./dto/query-feed.dto";
import { CreatePostCommentDto } from "./dto/create-comment.dto";
import { SharePostDto } from "./dto/share-post.dto";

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
  pageSize: number = 10;
}

@Controller()
export class FeedController {
  constructor(private readonly posts: PostsService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get("feed/posts")
  feed(@CurrentUser() user: AuthUser | null, @Query() query: QueryFeedDto) {
    return this.posts.listFeed(user?.sub ?? null, query);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get("businesses/:identifier/posts")
  businessPosts(
    @Param("identifier") identifier: string,
    @CurrentUser() user: AuthUser | null,
    @Query() query: QueryBusinessPostsDto,
  ) {
    return this.posts.listBusinessPosts(identifier, user?.sub ?? null, query);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get("posts/:id")
  detail(@Param("id") id: string, @CurrentUser() user: AuthUser | null) {
    return this.posts.getPost(id, user?.sub ?? null);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Post("posts/:id/view")
  view(@Param("id") id: string) {
    return this.posts.recordView(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post("posts/:id/like")
  like(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.posts.like(id, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("posts/:id/like")
  unlike(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.posts.unlike(id, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Post("posts/:id/bookmark")
  bookmark(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.posts.bookmark(id, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("posts/:id/bookmark")
  unbookmark(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.posts.unbookmark(id, user.sub);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get("posts/:id/comments")
  comments(@Param("id") id: string) {
    return this.posts.listComments(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post("posts/:id/comments")
  createComment(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: CreatePostCommentDto,
  ) {
    return this.posts.createComment(id, user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("posts/:id/comments/:commentId")
  removeComment(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Param("commentId") commentId: string,
  ) {
    return this.posts.removeComment(id, commentId, user.sub);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Post("posts/:id/share")
  share(
    @CurrentUser() user: AuthUser | null,
    @Param("id") id: string,
    @Body() dto: SharePostDto,
  ) {
    return this.posts.share(id, user?.sub ?? null, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post("businesses/:id/follow")
  follow(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.posts.follow(id, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("businesses/:id/follow")
  unfollow(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.posts.unfollow(id, user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get("me/posts/liked")
  likedPosts(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryBusinessPostsDto,
  ) {
    return this.posts.listUserPosts(user.sub, "liked", query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("me/posts/saved")
  savedPosts(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryBusinessPostsDto,
  ) {
    return this.posts.listUserPosts(user.sub, "saved", query);
  }

  @UseGuards(JwtAuthGuard)
  @Get("me/posts/following")
  followingPosts(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryBusinessPostsDto,
  ) {
    return this.posts.listUserPosts(user.sub, "following", query);
  }
}
