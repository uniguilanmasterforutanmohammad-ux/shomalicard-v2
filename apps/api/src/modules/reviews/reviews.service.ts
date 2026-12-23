import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { CreateReviewDto } from "./dto/create-review.dto";

const reviewSelect = {
  id: true,
  rating: true,
  comment: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, fullName: true, avatarUrl: true } },
} as const;

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(identifier: string) {
    const business = await this.findBusiness(identifier);
    const [items, aggregate] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where: { businessId: business.id, status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        select: reviewSelect,
      }),
      this.prisma.review.aggregate({
        where: { businessId: business.id, status: "APPROVED" },
        _avg: { rating: true },
        _count: { _all: true },
      }),
    ]);
    return {
      items,
      average: aggregate._avg.rating ?? 0,
      count: aggregate._count._all,
    };
  }

  async upsert(userId: string, identifier: string, dto: CreateReviewDto) {
    const business = await this.findBusiness(identifier);
    const comment = dto.comment?.trim() || null;
    const review = await this.prisma.review.upsert({
      where: {
        businessId_userId: { businessId: business.id, userId },
      },
      create: {
        businessId: business.id,
        userId,
        rating: dto.rating,
        comment,
        status: "PENDING",
      },
      update: {
        rating: dto.rating,
        comment,
        status: "PENDING",
        moderatedAt: null,
        rejectionReason: null,
      },
      select: reviewSelect,
    });
    await this.recalculate(business.id);
    return review;
  }

  async removeMine(userId: string, identifier: string) {
    const business = await this.findBusiness(identifier);
    await this.prisma.review.deleteMany({
      where: { businessId: business.id, userId },
    });
    await this.recalculate(business.id);
    return { ok: true };
  }

  async adminSetStatus(
    id: string,
    status: "APPROVED" | "REJECTED",
    rejectionReason?: string,
  ) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      select: { id: true, businessId: true },
    });
    if (!review) {
      throw new NotFoundException("نظر یافت نشد");
    }
    const updated = await this.prisma.review.update({
      where: { id },
      data: {
        status,
        moderatedAt: new Date(),
        rejectionReason:
          status === "REJECTED"
            ? rejectionReason?.trim() || "نظر مورد تأیید نیست"
            : null,
      },
      select: { id: true, status: true },
    });
    await this.recalculate(review.businessId);
    return updated;
  }

  private async recalculate(businessId: string) {
    const aggregate = await this.prisma.review.aggregate({
      where: { businessId, status: "APPROVED" },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await this.prisma.business.update({
      where: { id: businessId },
      data: {
        ratingAverage: aggregate._avg.rating ?? 0,
        reviewCount: aggregate._count._all,
      },
    });
  }

  private async findBusiness(identifier: string) {
    const business = await this.prisma.business.findFirst({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        OR: [{ publicCode: identifier }, { slug: identifier }],
      },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    return business;
  }
}
