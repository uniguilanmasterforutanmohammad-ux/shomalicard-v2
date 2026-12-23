import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CreateReviewDto } from "./dto/create-review.dto";
import { ReviewsService } from "./reviews.service";

@Controller("businesses")
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get(":identifier/reviews")
  list(@Param("identifier") identifier: string) {
    return this.reviews.list(identifier);
  }

  @UseGuards(JwtAuthGuard)
  @Post(":identifier/reviews")
  upsert(
    @CurrentUser() user: AuthUser,
    @Param("identifier") identifier: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.upsert(user.sub, identifier, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(":identifier/reviews/mine")
  removeMine(
    @CurrentUser() user: AuthUser,
    @Param("identifier") identifier: string,
  ) {
    return this.reviews.removeMine(user.sub, identifier);
  }
}
