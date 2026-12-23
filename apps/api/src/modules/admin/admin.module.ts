import { Module } from "@nestjs/common";
import { BannerAdsModule } from "../banner-ads/banner-ads.module";
import { BusinessesModule } from "../businesses/businesses.module";
import { CategoriesModule } from "../categories/categories.module";
import { CitiesModule } from "../cities/cities.module";
import { PostsModule } from "../posts/posts.module";
import { ReviewsModule } from "../reviews/reviews.module";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";

@Module({
  imports: [
    BusinessesModule,
    CategoriesModule,
    CitiesModule,
    BannerAdsModule,
    ReviewsModule,
    PostsModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
