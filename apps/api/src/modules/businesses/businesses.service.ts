import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { slugify } from "../../common/utils/slug.util";
import {
  BusinessStatus,
  Prisma,
} from "../../generated/prisma/client";
import { NotificationsService } from "../notifications/notifications.service";
import { BusinessAccessService } from "../business-access/business-access.service";
import { ALL_BUSINESS_ADMIN_PERMISSIONS } from "../business-access/business-access.helpers";
import {
  BannerAdsService,
  type PublicBannerAd,
} from "../banner-ads/banner-ads.service";
import {
  BOOST_SLUGS,
  BOOST_PLACEMENTS,
  applicableBoostEntries,
  boostIconKey,
  mergeNewestWithBoosted,
  pickActiveBoost,
  remainingDays,
} from "../boosts/boost-ranking";
import { StoreService } from "../store/store.service";
import type { DisplayRestrictions } from "../store/store-plans";
import {
  BUSINESS_STATUSES,
  type BusinessStatusInput,
  UpdateBusinessStatusDto,
} from "./dto/admin-business.dto";
import { CreateBusinessDto } from "./dto/create-business.dto";
import { QueryBusinessesDto } from "./dto/query-businesses.dto";
import { CreateBusinessReportDto } from "./dto/report-business.dto";
import { RecordBusinessClickDto } from "./dto/record-business-click.dto";
import { UpdateBusinessDto } from "./dto/update-business.dto";
import {
  buildPublicBusinessOrderBy,
  buildPublicBusinessWhere,
} from "./business-query";
import {
  attachInteractionFlags,
  normalizeReportInput,
} from "./business-interactions";
import { randomPublicCode } from "./public-code";
import { buildHouseAdPool, HouseAdInfo } from "./house-ads";
import { insertInListAds } from "./in-list-ads";

const businessCard = {
  id: true,
  slug: true,
  publicCode: true,
  name: true,
  managerName: true,
  description: true,
  logoUrl: true,
  coverUrl: true,
  phone: true,
  phones: true,
  address: true,
  latitude: true,
  longitude: true,
  requestedCityName: true,
  requestedCategoryName: true,
  status: true,
  isVerified: true,
  licenseVerifiedAt: true,
  ratingAverage: true,
  reviewCount: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true, icon: true } },
  city: { select: { id: true, name: true, slug: true } },
} as const;

type BusinessCardPayload = Prisma.BusinessGetPayload<{
  select: typeof businessCard;
}>;

type DirectoryItem = BusinessCardPayload & {
  boost: BusinessBoostInfo | null;
  adPlacement: string | null;
  houseAd?: HouseAdInfo | null;
  bannerAd?: PublicBannerAd | null;
};

const businessDetail = {
  ...businessCard,
  viewCount: true,
  socialLinks: true,
  rejectionReason: true,
  reviewedAt: true,
  updatedAt: true,
  owner: { select: { id: true, fullName: true, phone: true } },
} as const;

export interface BusinessBoostInfo {
  id: string;
  slug: string;
  label: string;
  expiresAt: Date | null;
  icon: string;
  placement: string;
}

@Injectable()
export class BusinessesService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: StoreService,
    private readonly notifications: NotificationsService,
    private readonly bannerAds: BannerAdsService,
    private readonly access: BusinessAccessService,
  ) {}

  async onModuleInit() {
    const missing = await this.prisma.business.findMany({
      where: { publicCode: null },
      select: { id: true },
    });
    for (const business of missing) {
      const publicCode = await this.generatePublicCode();
      await this.prisma.business
        .update({ where: { id: business.id }, data: { publicCode } })
        .catch(() => undefined);
    }
  }

  private async generatePublicCode(): Promise<string> {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const code = randomPublicCode();
      const existing = await this.prisma.business.findUnique({
        where: { publicCode: code },
        select: { id: true },
      });
      if (!existing) {
        return code;
      }
    }
    throw new BadRequestException("تولید کد عمومی ناموفق بود");
  }

  async findAll(query: QueryBusinessesDto, userId?: string) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;

    const where = buildPublicBusinessWhere(query);
    const now = new Date();
    const useBoostOrder = !query.sort || query.sort === "newest";
    const start = (page - 1) * pageSize;

    const adConfig = await this.getAdConfig();
    const topAdEntries = adConfig.topAdEnabled
      ? await this.getActiveTopAdEntries(now, adConfig.maxSlots)
      : [];
    const topAdIds = topAdEntries.map((entry) => entry.business.id);
    const normalWhere: Prisma.BusinessWhereInput = topAdIds.length
      ? { AND: [where, { id: { notIn: topAdIds } }] }
      : where;

    let items: Array<
      Prisma.BusinessGetPayload<{ select: typeof businessCard }>
    > = [];
    let total = 0;

    if (useBoostOrder) {
      const boostEntries = (
        await this.getApplicableBoostedEntries(
          {
            city: query.city,
            category: query.category,
            search: query.search,
          },
          now,
        )
      ).filter((entry) => !topAdIds.includes(entry.businessId));
      if (boostEntries.length > 0) {
        const boostedIds = boostEntries.map((entry) => entry.businessId);
        const [boostedItems, count] = await Promise.all([
          this.prisma.business.findMany({
            where: { ...normalWhere, id: { in: boostedIds } },
            select: businessCard,
          }),
          this.prisma.business.count({ where: normalWhere }),
        ]);
        total = count;
        const byId = new Map(boostedItems.map((item) => [item.id, item]));
        const orderedBoosted = boostEntries
          .map((entry) => {
            const item = byId.get(entry.businessId);
            return item ? { item, startedAt: entry.startedAt } : null;
          })
          .filter(
            (
              entry,
            ): entry is {
              item: Prisma.BusinessGetPayload<{
                select: typeof businessCard;
              }>;
              startedAt: Date;
            } => entry !== null,
          );
        const actualBoostedIds = orderedBoosted.map((entry) => entry.item.id);
        const normalItems = await this.prisma.business.findMany({
          where: { ...normalWhere, id: { notIn: actualBoostedIds } },
          select: businessCard,
          orderBy: buildPublicBusinessOrderBy(query.sort),
          take: start + pageSize,
        });
        items = mergeNewestWithBoosted(orderedBoosted, normalItems).slice(
          start,
          start + pageSize,
        );
      } else {
        const [found, count] = await this.prisma.$transaction([
          this.prisma.business.findMany({
            where: normalWhere,
            select: businessCard,
            orderBy: buildPublicBusinessOrderBy(query.sort),
            skip: start,
            take: pageSize,
          }),
          this.prisma.business.count({ where: normalWhere }),
        ]);
        items = found;
        total = count;
      }
    } else {
      const [found, count] = await this.prisma.$transaction([
        this.prisma.business.findMany({
          where: normalWhere,
          select: businessCard,
          orderBy: buildPublicBusinessOrderBy(query.sort),
          skip: start,
          take: pageSize,
        }),
        this.prisma.business.count({ where: normalWhere }),
      ]);
      items = found;
      total = count;
    }

    const boostInfo = await this.getActiveBoostInfoMap(
      items.map((item) => item.id),
      now,
    );
    const normalWithBoost = items.map((item) => ({
      ...item,
      boost: boostInfo.get(item.id) ?? null,
      adPlacement: null as string | null,
      houseAd: null as HouseAdInfo | null,
      bannerAd: null as PublicBannerAd | null,
    }));

    const inListEntries = adConfig.inListEnabled
      ? await this.getActiveInListAds(now)
      : [];
    const inListItems = inListEntries.map((entry) => ({
      ...entry.business,
      boost: entry.boost,
      adPlacement: "in-list" as string | null,
      houseAd: null as HouseAdInfo | null,
      bannerAd: null as PublicBannerAd | null,
    }));
    const houseAdItems = buildHouseAdPool().map((ad) =>
      this.buildHouseAdItem(ad, now),
    );
    let resultItems: DirectoryItem[] = insertInListAds(
      normalWithBoost,
      inListItems,
      houseAdItems,
      {
        page,
        pageSize,
        insertEvery: adConfig.insertEvery,
      },
    );
    const bannerSettings =
      query.city && query.category
        ? await this.bannerAds.getSettings()
        : null;
    const targetedBannerAds =
      bannerSettings?.isEnabled && query.city && query.category
        ? await this.bannerAds.getActiveForTarget({
            citySlug: query.city,
            categorySlug: query.category,
          })
        : [];
    if (bannerSettings?.isEnabled && targetedBannerAds.length > 0) {
      resultItems = this.bannerAds.insertIntoList({
        items: resultItems,
        ads: targetedBannerAds,
        insertEvery: Math.max(1, bannerSettings.insertEvery),
        isCountable: (item) =>
          !item.adPlacement && !item.houseAd && !item.bannerAd,
        createBannerItem: (ad, index) =>
          this.buildBannerItem(ad, index, now, page),
      });
    }

    const topAds =
      page === 1
        ? topAdEntries.map((entry) => ({
            ...entry.business,
            boost: entry.boost,
            adPlacement: "top" as string | null,
            houseAd: null as HouseAdInfo | null,
            bannerAd: null as PublicBannerAd | null,
          }))
        : [];

    const allIds = Array.from(
      new Set([
        ...resultItems
          .filter((item) => !item.houseAd && !item.bannerAd)
          .map((item) => item.id),
        ...topAds.map((item) => item.id),
      ]),
    );
    const interactions = await this.getInteractionState(userId, allIds);

    return {
      items: attachInteractionFlags(
        resultItems,
        interactions.saved,
        interactions.liked,
      ),
      topAds: attachInteractionFlags(
        topAds,
        interactions.saved,
        interactions.liked,
      ),
      total,
      page,
      pageSize,
      hasMore: page * pageSize < total,
      adInsertEvery: adConfig.insertEvery,
    };
  }

  private async getAdConfig() {
    const packages = await this.prisma.boostPackage.findMany({
      where: {
        slug: { in: [BOOST_SLUGS.TOP_AD, BOOST_SLUGS.IN_LIST_AD] },
        isActive: true,
      },
      select: { slug: true, maxSlots: true, insertEvery: true },
    });
    const topAd = packages.find((pack) => pack.slug === BOOST_SLUGS.TOP_AD);
    const inList = packages.find(
      (pack) => pack.slug === BOOST_SLUGS.IN_LIST_AD,
    );
    return {
      topAdEnabled: Boolean(topAd),
      maxSlots: Math.max(1, topAd?.maxSlots ?? 1),
      inListEnabled: Boolean(inList),
      insertEvery: Math.max(1, inList?.insertEvery ?? 5),
    };
  }

  private toBoostInfo(boost: {
    id: string;
    startedAt: Date;
    expiresAt: Date | null;
    package: { slug: string; name: string };
  }): BusinessBoostInfo {
    return {
      id: boost.id,
      slug: boost.package.slug,
      label: boost.package.name,
      expiresAt: boost.expiresAt,
      icon: boostIconKey(boost.package.slug),
      placement: BOOST_PLACEMENTS[boost.package.slug] ?? "top",
    };
  }

  private async getActiveTopAdEntries(now: Date, maxSlots: number) {
    const boosts = await this.prisma.businessBoost.findMany({
      where: {
        status: { in: ["ACTIVE", "SCHEDULED"] },
        startedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        package: { slug: BOOST_SLUGS.TOP_AD },
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: {
        id: true,
        startedAt: true,
        expiresAt: true,
        businessId: true,
        package: { select: { slug: true, name: true } },
        business: { select: businessCard },
      },
      orderBy: { startedAt: "asc" },
      take: maxSlots * 4,
    });
    const seen = new Set<string>();
    const entries: Array<{
      business: Prisma.BusinessGetPayload<{ select: typeof businessCard }>;
      boost: BusinessBoostInfo;
    }> = [];
    for (const boost of boosts) {
      if (seen.has(boost.businessId)) {
        continue;
      }
      seen.add(boost.businessId);
      entries.push({
        business: boost.business,
        boost: this.toBoostInfo(boost),
      });
      if (entries.length >= maxSlots) {
        break;
      }
    }
    return entries;
  }

  private async getActiveInListAds(now: Date) {
    const boosts = await this.prisma.businessBoost.findMany({
      where: {
        status: { in: ["ACTIVE", "SCHEDULED"] },
        startedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        package: { slug: BOOST_SLUGS.IN_LIST_AD },
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: {
        id: true,
        startedAt: true,
        expiresAt: true,
        businessId: true,
        package: { select: { slug: true, name: true } },
        business: { select: businessCard },
      },
      orderBy: { startedAt: "desc" },
      take: 100,
    });
    const seen = new Set<string>();
    const entries: Array<{
      business: Prisma.BusinessGetPayload<{ select: typeof businessCard }>;
      boost: BusinessBoostInfo;
    }> = [];
    for (const boost of boosts) {
      if (seen.has(boost.businessId)) {
        continue;
      }
      seen.add(boost.businessId);
      entries.push({
        business: boost.business,
        boost: this.toBoostInfo(boost),
      });
    }
    return this.shuffle(entries);
  }

  private shuffle<T>(items: T[]): T[] {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap], copy[index]];
    }
    return copy;
  }

  private buildHouseAdItem(ad: HouseAdInfo, now: Date): DirectoryItem {
    return {
      id: ad.id,
      slug: ad.id,
      publicCode: null,
      name: ad.title,
      managerName: null,
      description: ad.description,
      logoUrl: null,
      coverUrl: null,
      phone: null,
      phones: null,
      address: null,
      latitude: null,
      longitude: null,
      requestedCityName: null,
      requestedCategoryName: null,
      status: BusinessStatus.ACTIVE,
      isVerified: false,
      licenseVerifiedAt: null,
      ratingAverage: 0,
      reviewCount: 0,
      createdAt: now,
      category: null,
      city: null,
      boost: null,
      adPlacement: "house",
      houseAd: ad,
      bannerAd: null,
    };
  }

  private buildBannerItem(
    ad: PublicBannerAd,
    index: number,
    now: Date,
    page: number,
  ): DirectoryItem {
    const id = `banner-${ad.id}-p${page}-${index}`;
    return {
      id,
      slug: id,
      publicCode: null,
      name: ad.title,
      managerName: null,
      description: null,
      logoUrl: null,
      coverUrl: null,
      phone: null,
      phones: null,
      address: null,
      latitude: null,
      longitude: null,
      requestedCityName: null,
      requestedCategoryName: null,
      status: BusinessStatus.ACTIVE,
      isVerified: false,
      licenseVerifiedAt: null,
      ratingAverage: 0,
      reviewCount: 0,
      createdAt: now,
      category: null,
      city: null,
      boost: null,
      adPlacement: "banner",
      houseAd: null,
      bannerAd: ad,
    };
  }

  private async getApplicableBoostedEntries(
    filters: { city?: string; category?: string; search?: string },
    now: Date,
  ) {
    const candidates = await this.prisma.businessBoost.findMany({
      where: {
        status: "ACTIVE",
        startedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        package: {
          slug: { in: [BOOST_SLUGS.LADDER, BOOST_SLUGS.TARGETED_LADDER] },
        },
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: {
        businessId: true,
        startedAt: true,
        expiresAt: true,
        package: { select: { slug: true } },
        business: {
          select: {
            city: { select: { slug: true } },
            category: { select: { slug: true } },
          },
        },
      },
      orderBy: { startedAt: "desc" },
    });
    return applicableBoostEntries(
      candidates.map((candidate) => ({
        businessId: candidate.businessId,
        slug: candidate.package.slug,
        startedAt: candidate.startedAt,
        expiresAt: candidate.expiresAt,
        citySlug: candidate.business.city?.slug ?? null,
        categorySlug: candidate.business.category?.slug ?? null,
      })),
      filters,
      now,
    );
  }

  private async getActiveBoostInfoMap(businessIds: string[], now: Date) {
    const map = new Map<
      string,
      {
        id: string;
        slug: string;
        label: string;
        expiresAt: Date | null;
        icon: string;
        placement: string;
      }
    >();
    if (businessIds.length === 0) {
      return map;
    }
    const boosts = await this.prisma.businessBoost.findMany({
      where: {
        businessId: { in: businessIds },
        status: { in: ["ACTIVE", "SCHEDULED"] },
        startedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        package: {
          slug: {
            in: [
              BOOST_SLUGS.TOP_AD,
              BOOST_SLUGS.LADDER,
              BOOST_SLUGS.TARGETED_LADDER,
              BOOST_SLUGS.IN_LIST_AD,
              BOOST_SLUGS.FEATURED,
            ],
          },
        },
      },
      select: {
        id: true,
        businessId: true,
        startedAt: true,
        expiresAt: true,
        package: { select: { slug: true, name: true } },
      },
      orderBy: { startedAt: "desc" },
    });
    const grouped = new Map<
      string,
      Array<{
        id: string;
        slug: string;
        label: string;
        startedAt: Date;
        expiresAt: Date | null;
      }>
    >();
    for (const boost of boosts) {
      const list = grouped.get(boost.businessId) ?? [];
      list.push({
        id: boost.id,
        slug: boost.package.slug,
        label: boost.package.name,
        startedAt: boost.startedAt,
        expiresAt: boost.expiresAt,
      });
      grouped.set(boost.businessId, list);
    }
    for (const [businessId, list] of grouped) {
      const best = pickActiveBoost(list);
      if (best) {
        map.set(businessId, {
          id: best.id,
          slug: best.slug,
          label: best.label,
          expiresAt: best.expiresAt,
          icon: boostIconKey(best.slug),
          placement: BOOST_PLACEMENTS[best.slug] ?? "top",
        });
      }
    }
    return map;
  }

  async findOne(
    identifier: string,
    view: "business" | "card" | "biolink" = "business",
    userId?: string,
  ) {
    const business = await this.prisma.business.findFirst({
      where: {
        deletedAt: null,
        status: BusinessStatus.ACTIVE,
        OR: [{ publicCode: identifier }, { slug: identifier }],
      },
      select: businessDetail,
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    const now = new Date();
    const boostInfo = await this.getActiveBoostInfoMap([business.id], now);
    const activeBoost = boostInfo.get(business.id) ?? null;
    void this.recordView(business.id, view, activeBoost?.id ?? null);
    // Metered pay-per-use subscriptions are charged lazily on public views.
    await this.store.chargeHourlyUsageIfDue(business.id).catch(() => undefined);
    const restrictions = await this.store.getDisplayRestrictions(business.id);
    const restricted = this.applyDisplayRestrictions(
      business,
      restrictions,
      view,
    );
    const [favorite, like] = userId
      ? await Promise.all([
          this.prisma.businessFavorite.findFirst({
            where: { businessId: business.id, userId },
            select: { id: true },
          }),
          this.prisma.businessLike.findFirst({
            where: { businessId: business.id, userId },
            select: { id: true },
          }),
        ])
      : [null, null];
    return {
      ...restricted,
      boost: activeBoost,
      isSaved: Boolean(favorite),
      isLiked: Boolean(like),
    };
  }

  private async recordView(
    businessId: string,
    view: string,
    boostId: string | null,
  ) {
    try {
      await this.prisma.$transaction([
        this.prisma.business.update({
          where: { id: businessId },
          data: { viewCount: { increment: 1 } },
        }),
        this.prisma.businessView.create({
          data: { businessId, view, boostId },
        }),
      ]);
    } catch {
      // View tracking must never break the public page.
    }
  }

  async recordClick(identifier: string, dto: RecordBusinessClickDto) {
    const business = await this.findActiveBusiness(identifier);
    let boostId: string | null = null;
    if (dto.boostId) {
      const boost = await this.prisma.businessBoost.findFirst({
        where: { id: dto.boostId, businessId: business.id },
        select: { id: true },
      });
      if (!boost) {
        throw new BadRequestException("بسته افزایش بازدید یافت نشد");
      }
      boostId = boost.id;
    }
    await this.prisma.businessClick.create({
      data: {
        businessId: business.id,
        boostId,
        source: dto.source?.trim() || "directory",
      },
    });
    return { recorded: true };
  }

  private async getInteractionState(
    userId: string | undefined,
    businessIds: string[],
  ) {
    if (!userId || businessIds.length === 0) {
      return { saved: new Set<string>(), liked: new Set<string>() };
    }
    const [favorites, likes] = await Promise.all([
      this.prisma.businessFavorite.findMany({
        where: { userId, businessId: { in: businessIds } },
        select: { businessId: true },
      }),
      this.prisma.businessLike.findMany({
        where: { userId, businessId: { in: businessIds } },
        select: { businessId: true },
      }),
    ]);
    return {
      saved: new Set(favorites.map((favorite) => favorite.businessId)),
      liked: new Set(likes.map((like) => like.businessId)),
    };
  }

  private async findActiveBusiness(identifier: string) {
    const business = await this.prisma.business.findFirst({
      where: {
        deletedAt: null,
        status: BusinessStatus.ACTIVE,
        OR: [{ publicCode: identifier }, { slug: identifier }],
      },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    return business;
  }

  async save(userId: string, identifier: string) {
    const business = await this.findActiveBusiness(identifier);
    await this.prisma.businessFavorite.upsert({
      where: {
        businessId_userId: { businessId: business.id, userId },
      },
      update: {},
      create: { businessId: business.id, userId },
    });
    return { saved: true };
  }

  async unsave(userId: string, identifier: string) {
    const business = await this.findActiveBusiness(identifier);
    await this.prisma.businessFavorite.deleteMany({
      where: { businessId: business.id, userId },
    });
    return { saved: false };
  }

  async like(userId: string, identifier: string) {
    const business = await this.findActiveBusiness(identifier);
    await this.prisma.businessLike.upsert({
      where: {
        businessId_userId: { businessId: business.id, userId },
      },
      update: {},
      create: { businessId: business.id, userId },
    });
    return { liked: true };
  }

  async unlike(userId: string, identifier: string) {
    const business = await this.findActiveBusiness(identifier);
    await this.prisma.businessLike.deleteMany({
      where: { businessId: business.id, userId },
    });
    return { liked: false };
  }

  async report(
    userId: string,
    identifier: string,
    dto: CreateBusinessReportDto,
  ) {
    const business = await this.findActiveBusiness(identifier);
    const report = normalizeReportInput(dto);
    return this.prisma.businessReport.create({
      data: {
        businessId: business.id,
        userId,
        ...report,
      },
      select: { id: true, status: true, createdAt: true },
    });
  }

  private applyDisplayRestrictions(
    business: Record<string, unknown>,
    restrictions: DisplayRestrictions,
    view: "business" | "card" | "biolink",
  ) {
    const hidden = restrictions[view] ?? [];
    if (hidden.length === 0) {
      return business;
    }
    const result: Record<string, unknown> = { ...business };
    if (view === "biolink") {
      const links = (business.socialLinks ?? {}) as Record<string, string>;
      result.socialLinks = Object.fromEntries(
        Object.entries(links).filter(([key]) => !hidden.includes(key)),
      );
      return result;
    }
    for (const key of hidden) {
      if (key === "socialLinks") {
        result.socialLinks = null;
      } else if (key in result) {
        result[key] = null;
      }
    }
    return result;
  }

  async findMine(userId: string) {
    const rows = await this.prisma.business.findMany({
      where: {
        deletedAt: null,
        OR: [
          { ownerId: userId },
          {
            admins: {
              some: { userId, status: "ACTIVE" },
            },
          },
        ],
      },
      select: {
        ...businessCard,
        ownerId: true,
        admins: {
          where: { userId, status: "ACTIVE" },
          select: { permissions: true },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(({ ownerId, admins, ...business }) => {
      const isOwner = ownerId === userId;
      return {
        ...business,
        access: {
          isOwner,
          permissions: isOwner
            ? ALL_BUSINESS_ADMIN_PERMISSIONS
            : (admins[0]?.permissions ?? []),
        },
      };
    });
  }

  async findMineById(userId: string, id: string) {
    const access = await this.access.resolve(userId, id);
    const business = await this.prisma.business.findFirst({
      where: { id, deletedAt: null },
      select: businessDetail,
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    return {
      ...business,
      access: {
        isOwner: access.isOwner,
        permissions: access.permissions,
      },
    };
  }

  async listLikedBusinesses(userId: string) {
    const rows = await this.prisma.businessLike.findMany({
      where: {
        userId,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      orderBy: { createdAt: "desc" },
      select: { business: { select: businessCard } },
    });
    return rows.map((row) => row.business);
  }

  async listSavedBusinesses(userId: string) {
    const rows = await this.prisma.businessFavorite.findMany({
      where: {
        userId,
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      orderBy: { createdAt: "desc" },
      select: { business: { select: businessCard } },
    });
    return rows.map((row) => row.business);
  }

  async findMineAccess(userId: string, id: string) {
    const access = await this.access.resolve(userId, id);
    return {
      isOwner: access.isOwner,
      permissions: access.permissions,
    };
  }

  async findMineDashboard(userId: string, id: string) {
    const access = await this.access.resolve(userId, id);
    const business = await this.prisma.business.findFirst({
      where: { id, deletedAt: null },
      select: businessDetail,
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const [
      likes,
      viewsLast30Days,
      clicks,
      clicksLast30Days,
      subscription,
      boosts,
    ] = await Promise.all([
      this.prisma.businessLike.count({ where: { businessId: id } }),
      this.prisma.businessView.count({
        where: { businessId: id, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.businessClick.count({ where: { businessId: id } }),
      this.prisma.businessClick.count({
        where: { businessId: id, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.store.getBusinessSubscriptionSummary(id),
      this.prisma.businessBoost.findMany({
        where: {
          businessId: id,
          status: "ACTIVE",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          paymentMethod: true,
          amount: true,
          startedAt: true,
          expiresAt: true,
          package: {
            select: {
              id: true,
              slug: true,
              name: true,
              price: true,
              durationDays: true,
              isOneTime: true,
            },
          },
        },
      }),
    ]);

    const rank = await this.computeDisplayRank(id, business.createdAt, now);

    return {
      ...business,
      stats: {
        likes,
        reviews: business.reviewCount,
        ratingAverage: business.ratingAverage,
        views: business.viewCount,
        viewsLast30Days,
        clicks,
        clicksLast30Days,
      },
      rank,
      subscription,
      access: {
        isOwner: access.isOwner,
        permissions: access.permissions,
      },
      activeBoosts: boosts.map((boost) => ({
        ...boost,
        remainingDays: remainingDays(boost.expiresAt, now),
      })),
    };
  }

  private async computeDisplayRank(
    businessId: string,
    createdAt: Date,
    now: Date,
  ) {
    const generalBoosts = await this.prisma.businessBoost.findMany({
      where: {
        status: { in: ["ACTIVE", "SCHEDULED"] },
        startedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        package: {
          slug: { in: [BOOST_SLUGS.TOP_AD, BOOST_SLUGS.LADDER] },
        },
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: {
        businessId: true,
        startedAt: true,
        package: { select: { slug: true } },
      },
      orderBy: { startedAt: "asc" },
    });
    const generalBoostedIds: string[] = [];
    const seen = new Set<string>();
    const orderedBoosts = [...generalBoosts].sort((a, b) => {
      const priority = (slug: string) =>
        slug === BOOST_SLUGS.TOP_AD ? 0 : 1;
      const diff =
        priority(a.package.slug) - priority(b.package.slug);
      if (diff !== 0) {
        return diff;
      }
      return a.startedAt.getTime() - b.startedAt.getTime();
    });
    for (const boost of orderedBoosts) {
      if (!seen.has(boost.businessId)) {
        seen.add(boost.businessId);
        generalBoostedIds.push(boost.businessId);
      }
    }

    const total = await this.prisma.business.count({
      where: { deletedAt: null, status: BusinessStatus.ACTIVE },
    });
    const boostedIndex = generalBoostedIds.indexOf(businessId);
    let rank: number;
    if (boostedIndex >= 0) {
      rank = boostedIndex + 1;
    } else {
      const newer = await this.prisma.business.count({
        where: {
          deletedAt: null,
          status: BusinessStatus.ACTIVE,
          createdAt: { gt: createdAt },
          ...(generalBoostedIds.length
            ? { id: { notIn: generalBoostedIds } }
            : {}),
        },
      });
      rank = generalBoostedIds.length + newer + 1;
    }
    return { businesses: rank, cards: rank, total };
  }

  async create(ownerId: string, dto: CreateBusinessDto) {
    const requestedCityName = dto.requestedCityName?.trim() || null;
    const requestedCategoryName = dto.requestedCategoryName?.trim() || null;
    if (!dto.cityId && !requestedCityName) {
      throw new BadRequestException("انتخاب یا درخواست شهر الزامی است");
    }
    if (!dto.categoryId && !requestedCategoryName) {
      throw new BadRequestException("انتخاب یا درخواست دسته‌بندی الزامی است");
    }
    await this.assertRefs(dto.cityId, dto.categoryId);
    const phones = this.normalizePhones(dto.phones, dto.phone);
    await this.assertVerifiedPhones(ownerId, phones);
    const licenseVerifiedAt = await this.resolveLicense(
      ownerId,
      dto.attachLicense,
    );
    const business = await this.prisma.business.create({
      data: {
        name: dto.name.trim(),
        managerName: dto.managerName.trim(),
        slug: slugify(dto.name),
        publicCode: await this.generatePublicCode(),
        description: dto.description?.trim() || null,
        phone: phones[0] ?? null,
        phones: phones.length
          ? (phones as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        coverUrl: dto.coverUrl || null,
        logoUrl: dto.logoUrl || null,
        address: dto.address?.trim() || null,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        requestedCityName,
        requestedCategoryName,
        socialLinks: dto.socialLinks ? { ...dto.socialLinks } : Prisma.JsonNull,
        cityId: dto.cityId ?? null,
        categoryId: dto.categoryId ?? null,
        ownerId,
        licenseVerifiedAt,
        status: BusinessStatus.PENDING,
      },
      select: businessCard,
    });
    await this.createTaxonomyRequests(business.id, ownerId, {
      city: requestedCityName,
      category: requestedCategoryName,
    });
    await this.store.assignDefaultSubscription(business.id, ownerId);
    return business;
  }

  mapList(query: {
    cityId?: string;
    categoryId?: string;
    search?: string;
    limit?: number;
  }) {
    const where: Prisma.BusinessWhereInput = {
      deletedAt: null,
      status: BusinessStatus.ACTIVE,
      latitude: { not: null },
      longitude: { not: null },
    };
    if (query.cityId) {
      where.cityId = query.cityId;
    }
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (query.search?.trim()) {
      where.name = { contains: query.search.trim(), mode: "insensitive" };
    }
    const take = Math.min(Math.max(query.limit ?? 500, 1), 1000);
    return this.prisma.business.findMany({
      where,
      take,
      orderBy: [{ ratingAverage: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        slug: true,
        publicCode: true,
        name: true,
        description: true,
        logoUrl: true,
        coverUrl: true,
        latitude: true,
        longitude: true,
        address: true,
        phone: true,
        phones: true,
        website: true,
        isVerified: true,
        licenseVerifiedAt: true,
        ratingAverage: true,
        reviewCount: true,
        category: { select: { id: true, name: true, slug: true, icon: true } },
        city: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  private async createTaxonomyRequests(
    businessId: string,
    userId: string,
    names: { city: string | null; category: string | null },
  ): Promise<void> {
    const entries: Array<{ type: "CITY" | "CATEGORY"; name: string }> = [];
    if (names.city) {
      entries.push({ type: "CITY", name: names.city });
    }
    if (names.category) {
      entries.push({ type: "CATEGORY", name: names.category });
    }
    for (const entry of entries) {
      const existing = await this.prisma.taxonomyRequest.findFirst({
        where: {
          type: entry.type,
          name: { equals: entry.name, mode: "insensitive" },
          status: "PENDING",
        },
        select: { id: true },
      });
      if (existing) {
        await this.prisma.taxonomyRequest.update({
          where: { id: existing.id },
          data: { businessId, userId },
        });
      } else {
        await this.prisma.taxonomyRequest.create({
          data: {
            type: entry.type,
            name: entry.name,
            businessId,
            userId,
          },
        });
      }
    }
  }

  async updateMine(userId: string, id: string, dto: UpdateBusinessDto) {
    const access = await this.access.resolve(userId, id, "BUSINESS_EDIT");
    if (dto.cityId || dto.categoryId) {
      await this.assertRefs(dto.cityId, dto.categoryId);
    }
    const licenseVerifiedAt = await this.resolveLicense(
      access.business.ownerId,
      dto.attachLicense,
    );

    const requestedCityName = dto.requestedCityName?.trim() || null;
    const requestedCategoryName = dto.requestedCategoryName?.trim() || null;
    const updated = await this.prisma.business.update({
      where: { id },
      data: {
        ...this.toUpdateData(dto),
        ...(licenseVerifiedAt ? { licenseVerifiedAt } : {}),
        status: BusinessStatus.PENDING,
        isVerified: false,
        rejectionReason: null,
        reviewedAt: null,
      },
      select: businessCard,
    });
    await this.createTaxonomyRequests(access.business.ownerId, userId, {
      city: requestedCityName,
      category: requestedCategoryName,
    });
    return updated;
  }

  async removeMine(userId: string, id: string) {
    await this.access.assertOwner(userId, id);
    await this.prisma.business.update({
      where: { id },
      data: { deletedAt: new Date(), status: BusinessStatus.SUSPENDED },
    });
    return { id };
  }

  async adminList(query: {
    status?: BusinessStatusInput;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.BusinessWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status as BusinessStatus;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { managerName: { contains: query.search, mode: "insensitive" } },
        { owner: { fullName: { contains: query.search, mode: "insensitive" } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.business.findMany({
        where,
        select: businessCard,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.business.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async adminDetail(id: string) {
    const business = await this.prisma.business.findFirst({
      where: { id, deletedAt: null },
      select: businessDetail,
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    return business;
  }

  async adminUpdate(id: string, dto: UpdateBusinessDto) {
    const business = await this.prisma.business.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, ownerId: true },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    if (dto.cityId || dto.categoryId) {
      await this.assertRefs(dto.cityId, dto.categoryId);
    }
    return this.prisma.business.update({
      where: { id },
      data: this.toUpdateData(dto),
      select: businessCard,
    });
  }

  async adminSetStatus(id: string, dto: UpdateBusinessStatusDto) {
    const business = await this.prisma.business.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        slug: true,
        publicCode: true,
        ownerId: true,
      },
    });
    if (!business) {
      throw new NotFoundException("کسب‌وکار یافت نشد");
    }
    if (!BUSINESS_STATUSES.includes(dto.status)) {
      throw new BadRequestException("وضعیت نامعتبر است");
    }

    const active = dto.status === "ACTIVE";
    const updated = await this.prisma.business.update({
      where: { id },
      data: {
        status: dto.status as BusinessStatus,
        isVerified: active,
        reviewedAt: new Date(),
        rejectionReason:
          dto.status === "REJECTED"
            ? dto.rejectionReason?.trim() || "اطلاعات نیاز به اصلاح دارد"
            : null,
      },
      select: { id: true, status: true, isVerified: true },
    });
    if (dto.status === "ACTIVE") {
      const publicIdentifier = business.publicCode ?? business.slug ?? id;
      await this.notifications.emit("business.approved", business.ownerId, {
        message: `کسب‌وکار «${business.name}» تأیید شد.`,
        link: `/businesses/${publicIdentifier}`,
        businessId: id,
        businessName: business.name,
      });
    } else if (dto.status === "REJECTED") {
      const publicIdentifier = business.publicCode ?? business.slug ?? id;
      await this.notifications.emit("business.rejected", business.ownerId, {
        message: `کسب‌وکار «${business.name}» رد شد.`,
        link: `/businesses/${publicIdentifier}`,
        businessId: id,
        businessName: business.name,
      });
    }
    return updated;
  }

  private toUpdateData(dto: UpdateBusinessDto): Prisma.BusinessUpdateInput {
    const phones =
      dto.phones === undefined ? undefined : this.normalizePhones(dto.phones);
    return {
      name: dto.name?.trim(),
      managerName: dto.managerName?.trim(),
      description: dto.description === undefined ? undefined : dto.description.trim() || null,
      phone: dto.phone === undefined ? undefined : dto.phone.trim() || null,
      phones:
        phones === undefined
          ? undefined
          : phones.length
            ? (phones as Prisma.InputJsonValue)
            : Prisma.JsonNull,
      coverUrl: dto.coverUrl === undefined ? undefined : dto.coverUrl || null,
      logoUrl: dto.logoUrl === undefined ? undefined : dto.logoUrl || null,
      address: dto.address === undefined ? undefined : dto.address.trim() || null,
      latitude: dto.latitude === undefined ? undefined : dto.latitude,
      longitude: dto.longitude === undefined ? undefined : dto.longitude,
      requestedCityName:
        dto.requestedCityName === undefined
          ? undefined
          : dto.requestedCityName.trim() || null,
      requestedCategoryName:
        dto.requestedCategoryName === undefined
          ? undefined
          : dto.requestedCategoryName.trim() || null,
      socialLinks:
        dto.socialLinks === undefined ? undefined : { ...dto.socialLinks },
      city: dto.cityId ? { connect: { id: dto.cityId } } : undefined,
      category: dto.categoryId ? { connect: { id: dto.categoryId } } : undefined,
    };
  }

  private normalizePhones(phones?: string[], phone?: string): string[] {
    const list = (phones ?? [])
      .map((value) => value.trim())
      .filter((value) => value.length > 0);
    if (list.length === 0 && phone?.trim()) {
      list.push(phone.trim());
    }
    return Array.from(new Set(list)).slice(0, 10);
  }

  private async assertVerifiedPhones(
    ownerId: string,
    phones: string[],
  ): Promise<void> {
    if (phones.length === 0) {
      throw new BadRequestException(
        "حداقل یک شماره موبایل تاییدشده را انتخاب کنید",
      );
    }
    const verified = await this.prisma.verifiedContact.findMany({
      where: { userId: ownerId, phone: { in: phones } },
      select: { phone: true },
    });
    const verifiedSet = new Set(verified.map((row) => row.phone));
    if (phones.some((phone) => !verifiedSet.has(phone))) {
      throw new BadRequestException(
        "فقط شماره‌های تاییدشده قابل انتخاب هستند",
      );
    }
  }

  private async resolveLicense(
    ownerId: string,
    attach?: boolean,
  ): Promise<Date | null> {
    if (!attach) {
      return null;
    }
    const user = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { licenseVerifiedAt: true },
    });
    if (!user?.licenseVerifiedAt) {
      throw new BadRequestException(
        "ابتدا استعلام اعتبار مجوز شغلی را با موفقیت انجام دهید",
      );
    }
    return new Date();
  }

  private async assertRefs(cityId?: string, categoryId?: string): Promise<void> {
    if (cityId) {
      const city = await this.prisma.city.findFirst({
        where: { id: cityId, isActive: true },
        select: { id: true },
      });
      if (!city) {
        throw new BadRequestException("شهر انتخاب‌شده معتبر نیست");
      }
    }
    if (categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new BadRequestException("دسته‌بندی انتخاب‌شده معتبر نیست");
      }
    }
  }
}
