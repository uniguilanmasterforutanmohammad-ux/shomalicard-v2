import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { PostsService } from "./posts.service";
import {
  ModeratePostCommentDto,
  QueryAdminPostCommentsDto,
  QueryAdminPostsDto,
  ReviewPostDto,
} from "./dto/admin-post.dto";
import { UpdatePostSettingsDto } from "./dto/update-post-settings.dto";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@Controller("admin")
export class AdminPostsController {
  constructor(private readonly posts: PostsService) {}

  @Get("posts")
  list(@Query() query: QueryAdminPostsDto) {
    return this.posts.adminList(query);
  }

  @Get("posts/stats")
  stats() {
    return this.posts.adminStats();
  }

  @Patch("posts/:id/review")
  review(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: ReviewPostDto,
  ) {
    return this.posts.adminReview(id, user.sub, dto);
  }

  @Get("post-comments")
  comments(@Query() query: QueryAdminPostCommentsDto) {
    return this.posts.adminListComments(query);
  }

  @Patch("post-comments/:id")
  moderateComment(
    @Param("id") id: string,
    @Body() dto: ModeratePostCommentDto,
  ) {
    return this.posts.adminModerateComment(id, dto);
  }

  @Get("post-settings")
  getSettings() {
    return this.posts.getSettings();
  }

  @Patch("post-settings")
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdatePostSettingsDto,
  ) {
    return this.posts.updateSettings(dto, user.sub);
  }
}
