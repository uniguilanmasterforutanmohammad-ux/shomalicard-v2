import type { Prisma } from "../../generated/prisma/client";
import type { QueryBusinessesDto } from "./dto/query-businesses.dto";

export const BUSINESS_SORTS = [
  "newest",
  "popular",
  "reviews",
  "alphabet",
] as const;

export type BusinessSort = (typeof BUSINESS_SORTS)[number];

export function buildPublicBusinessWhere(
  query: Pick<QueryBusinessesDto, "city" | "category" | "search">,
): Prisma.BusinessWhereInput {
  const where: Prisma.BusinessWhereInput = {
    deletedAt: null,
    status: "ACTIVE",
  };
  if (query.city) where.city = { slug: query.city };
  if (query.category) where.category = { slug: query.category };
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { description: { contains: query.search, mode: "insensitive" } },
      { managerName: { contains: query.search, mode: "insensitive" } },
      { owner: { fullName: { contains: query.search, mode: "insensitive" } } },
    ];
  }
  return where;
}

export function buildPublicBusinessOrderBy(
  sort?: string,
): Prisma.BusinessOrderByWithRelationInput[] {
  switch (sort) {
    case "popular":
      return [
        { ratingAverage: "desc" },
        { reviewCount: "desc" },
        { createdAt: "desc" },
      ];
    case "reviews":
      return [
        { reviewCount: "desc" },
        { ratingAverage: "desc" },
        { createdAt: "desc" },
      ];
    case "alphabet":
      return [{ name: "asc" }];
    case "newest":
    default:
      return [{ createdAt: "desc" }];
  }
}
