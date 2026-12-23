import { Module } from "@nestjs/common";
import { BusinessAccessModule } from "../business-access/business-access.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { AdminPostsController } from "./admin-posts.controller";
import { BusinessPostsController } from "./business-posts.controller";
import { FeedController } from "./feed.controller";
import { PostsService } from "./posts.service";

@Module({
  imports: [BusinessAccessModule, NotificationsModule],
  controllers: [
    BusinessPostsController,
    FeedController,
    AdminPostsController,
  ],
  providers: [PostsService],
  exports: [PostsService],
})
export class PostsModule {}
