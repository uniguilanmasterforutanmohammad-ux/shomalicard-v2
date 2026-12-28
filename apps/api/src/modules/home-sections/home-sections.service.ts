import {
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from "@nestjs/common";
import { randomInt } from "node:crypto";
import { PrismaService } from "../../common/prisma/prisma.service";
import { BusinessStatus, Prisma } from "../../generated/prisma/client";
import {
  BOOST_PLACEMENTS,
  BOOST_SLUGS,
  boostIconKey,
  pickActiveBoost,
} from "../boosts/boost-ranking";
import type { UpdateHomeSectionDto } from "./dto/home-section.dto";

const homeBusinessCardSelect = {
  id: true,
  slug: true,
  publicCode: true,
  name: true,
  logoUrl: true,
  coverUrl: true,
  isVerified: true,
  category: { select: { id: true, name: true, slug: true } },
  city: { select: { id: true, name: true, slug: true } },
} as const;

export type HomeBusinessCard = Prisma.BusinessGetPayload<{
  select: typeof homeBusinessCardSelect;
}>;

export interface HomeBoostInfo {
  id: string;
  slug: string;
  label: string;
  expiresAt: Date | null;
  icon: string;
  placement: string;
}

export type HomeSectionItem = HomeBusinessCard & {
  boost?: HomeBoostInfo | null;
  adPlacement?: "top" | "in-list" | null;
};

export interface PublicHomeSection {
  key: string;
  title: string;
  subtitle: string | null;
  displayCount: number;
  sortOrder: number;
  city: { id: string; name: string; slug: string } | null;
  category: { id: string; name: string; slug: string } | null;
  items: HomeSectionItem[];
}

interface HomeSectionSettingRecord {
  key: string;
  title: string;
  subtitle: string | null;
  isActive: boolean;
  displayCount: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

interface FeaturedPackageRecord {
  id: string;
  maxSlots: number;
  durationDays: number;
  price: number;
}

const DEFAULT_HOME_SECTIONS = [
  {
    key: "latest",
    title: "جدیدترین‌ها",
    subtitle: "جدیدترین کسب‌وکارهای تأییدشده و فعال",
    displayCount: 6,
    sortOrder: 0,
  },
  {
    key: BOOST_SLUGS.FEATURED,
    title: "ویژه‌ها",
    subtitle: "کسب‌وکارهای ویژه‌شده در شمالی‌کارت",
    displayCount: 6,
    sortOrder: 1,
  },
  {
    key: "exclusive",
    title: "اختصاصی یک شهر و دسته‌بندی",
    subtitle: null,
    displayCount: 6,
    sortOrder: 2,
  },
  {
    key: BOOST_SLUGS.LADDER,
    title: "نردبان",
    subtitle: "کسب‌وکارهایی که با بسته نردبان در صدر قرار گرفته‌اند",
    displayCount: 6,
    sortOrder: 3,
  },
  {
    key: BOOST_SLUGS.TARGETED_LADDER,
    title: "نردبان هدفمند",
    subtitle: "کسب‌وکارهای هدفمند در شهر و دسته‌بندی خودشان",
    displayCount: 6,
    sortOrder: 4,
  },
  {
    key: BOOST_SLUGS.TOP_AD,
    title: "تبلیغات",
    subtitle: "کسب‌وکارهای تبلیغاتی فعال",
    displayCount: 6,
    sortOrder: 5,
  },
  {
    key: BOOST_SLUGS.IN_LIST_AD,
    title: "تبلیغات در لیست",
    subtitle: "کسب‌وکارهای تبلیغاتی درون لیست",
    displayCount: 6,
    sortOrder: 6,
  },
] as const;

// Short-lived in-memory cache for the public homepage payload. The homepage is
// the busiest public surface and `getPublicSections` runs several queries per
// call; a 30s TTL keeps TTFB low without making admin edits feel stale (admin
// updates invalidate the cache immediately).
const PUBLIC_SECTIONS_CACHE_TTL_MS = 30_000;

@Injectable()
export class HomeSectionsService implements OnModuleInit {
  private defaultsEnsured = false;
  private publicCache: {
    data: PublicHomeSection[];
    expiresAt: number;
  } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureDefaultSettings();
  }

  async getPublicSections() {
    if (this.publicCache && this.publicCache.expiresAt > Date.now()) {
      return this.publicCache.data;
    }
    await this.ensureDefaultSettings();
    const now = new Date();
    const [settings, featuredPackage] = await Promise.all([
      this.prisma.homeSectionSetting.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
      }),
      this.prisma.boostPackage.findUnique({
        where: { slug: BOOST_SLUGS.FEATURED },
        select: { maxSlots: true },
      }),
    ]);
    const sections = await Promise.all(
      settings.map((setting) =>
        this.buildPublicSection(setting, featuredPackage, now),
      ),
    );
    const businessIds = Array.from(
      new Set(sections.flatMap((section) => section.items.map((item) => item.id))),
    );
    const boostMap = await this.getActiveBoostMap(businessIds, now);
    const result = sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({
        ...item,
        boost: item.boost ?? boostMap.get(item.id) ?? null,
      })),
    }));
    this.publicCache = {
      data: result,
      expiresAt: Date.now() + PUBLIC_SECTIONS_CACHE_TTL_MS,
    };
    return result;
  }

  async getAdminSections() {
    await this.ensureDefaultSettings();
    const [settings, featuredPackage] = await Promise.all([
      this.prisma.homeSectionSetting.findMany({
        orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
      }),
      this.prisma.boostPackage.findUnique({
        where: { slug: BOOST_SLUGS.FEATURED },
        select: {
          id: true,
          maxSlots: true,
          durationDays: true,
          price: true,
        },
      }),
    ]);
    return settings.map((setting) =>
      this.presentAdminSection(setting, featuredPackage),
    );
  }

  async updateAdminSection(key: string, dto: UpdateHomeSectionDto) {
    await this.ensureDefaultSettings();
    const existing = await this.prisma.homeSectionSetting.findUnique({
      where: { key },
      select: { key: true },
    });
    if (!existing) {
      throw new NotFoundException("کادر صفحه اصلی یافت نشد");
    }

    const settingData: Prisma.HomeSectionSettingUpdateInput = {};
    if (dto.title !== undefined) settingData.title = dto.title.trim();
    if (dto.subtitle !== undefined) {
      settingData.subtitle = dto.subtitle.trim() || null;
    }
    if (dto.isActive !== undefined) settingData.isActive = dto.isActive;
    if (dto.displayCount !== undefined) {
      settingData.displayCount = dto.displayCount;
    }
    if (dto.sortOrder !== undefined) settingData.sortOrder = dto.sortOrder;

    if (key === BOOST_SLUGS.FEATURED) {
      const pack = await this.prisma.boostPackage.findUnique({
        where: { slug: BOOST_SLUGS.FEATURED },
        select: { id: true },
      });
      if (!pack) {
        throw new NotFoundException("بسته ویژه‌ها یافت نشد");
      }
      const packageData: Prisma.BoostPackageUpdateInput = {
        isOneTime: false,
      };
      if (dto.displayCount !== undefined) {
        packageData.maxSlots = dto.displayCount;
      }
      if (dto.durationDays !== undefined) {
        packageData.durationDays = dto.durationDays;
      }
      if (dto.price !== undefined) {
        packageData.price = dto.price;
      }
      const operations: Prisma.PrismaPromise<unknown>[] = [
        this.prisma.boostPackage.update({
          where: { id: pack.id },
          data: packageData,
        }),
      ];
      if (Object.keys(settingData).length > 0) {
        operations.unshift(
          this.prisma.homeSectionSetting.update({
            where: { key },
            data: settingData,
          }),
        );
      }
      await this.prisma.$transaction(operations);
    } else if (Object.keys(settingData).length > 0) {
      await this.prisma.homeSectionSetting.update({
        where: { key },
        data: settingData,
      });
    }

    this.publicCache = null;
    const sections = await this.getAdminSections();
    return sections.find((section) => section.key === key) ?? null;
  }

  private async ensureDefaultSettings() {
    if (this.defaultsEnsured) {
      return;
    }
    const existingKeys = new Set(
      (
        await this.prisma.homeSectionSetting
          .findMany({
            where: {
              key: { in: DEFAULT_HOME_SECTIONS.map((setting) => setting.key) },
            },
            select: { key: true },
          })
          .catch(() => [])
      ).map((setting) => setting.key),
    );
    for (const setting of DEFAULT_HOME_SECTIONS) {
      if (existingKeys.has(setting.key)) {
        continue;
      }
      await this.prisma.homeSectionSetting
        .create({
          data: {
            key: setting.key,
            title: setting.title,
            subtitle: setting.subtitle,
            displayCount: setting.displayCount,
            sortOrder: setting.sortOrder,
          },
        })
        .catch(() => undefined);
    }
    this.defaultsEnsured = true;
  }

  private async buildPublicSection(
    setting: HomeSectionSettingRecord,
    featuredPackage: { maxSlots: number } | null,
    now: Date,
  ): Promise<PublicHomeSection> {
    const base = {
      key: setting.key,
      title: setting.title,
      subtitle: setting.subtitle,
      displayCount: setting.displayCount,
      sortOrder: setting.sortOrder,
      city: null as { id: string; name: string; slug: string } | null,
      category: null as { id: string; name: string; slug: string } | null,
      items: [] as HomeSectionItem[],
    };

    if (setting.key === "latest") {
      return {
        ...base,
        items: await this.prisma.business.findMany({
          where: { deletedAt: null, status: BusinessStatus.ACTIVE },
          select: homeBusinessCardSelect,
          orderBy: { createdAt: "desc" },
          take: Math.max(1, setting.displayCount),
        }),
      };
    }

    if (setting.key === BOOST_SLUGS.FEATURED) {
      const displayCount = Math.max(
        1,
        featuredPackage?.maxSlots ?? setting.displayCount,
      );
      return {
        ...base,
        displayCount,
        items: await this.getBoostSection(
          BOOST_SLUGS.FEATURED,
          displayCount,
          now,
        ),
      };
    }

    if (setting.key === "exclusive") {
      const selection = await this.getDailyExclusiveSelection(now);
      if (!selection) {
        return base;
      }
      return {
        ...base,
        city: selection.city,
        category: selection.category,
        items: await this.prisma.business.findMany({
          where: {
            deletedAt: null,
            status: BusinessStatus.ACTIVE,
            cityId: selection.cityId,
            categoryId: selection.categoryId,
          },
          select: homeBusinessCardSelect,
          orderBy: { createdAt: "desc" },
          take: Math.max(1, setting.displayCount),
        }),
      };
    }

    return {
      ...base,
      items: await this.getBoostSection(
        setting.key,
        Math.max(1, setting.displayCount),
        now,
      ),
    };
  }

  private async getBoostSection(slug: string, take: number, now: Date) {
    const boosts = await this.prisma.businessBoost.findMany({
      where: {
        status: { in: ["ACTIVE", "SCHEDULED"] },
        startedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        package: { slug },
        business: { deletedAt: null, status: BusinessStatus.ACTIVE },
      },
      select: {
        id: true,
        businessId: true,
        startedAt: true,
        expiresAt: true,
        package: { select: { slug: true, name: true } },
        business: { select: homeBusinessCardSelect },
      },
      orderBy: { startedAt: "desc" },
      take: Math.max(take * 4, take),
    });
    const seen = new Set<string>();
    const items: HomeSectionItem[] = [];
    for (const boost of boosts) {
      if (seen.has(boost.businessId)) {
        continue;
      }
      seen.add(boost.businessId);
      items.push({
        ...boost.business,
        adPlacement:
          boost.package.slug === BOOST_SLUGS.TOP_AD
            ? "top"
            : boost.package.slug === BOOST_SLUGS.IN_LIST_AD
              ? "in-list"
              : null,
        boost: {
          id: boost.id,
          slug: boost.package.slug,
          label: boost.package.name,
          expiresAt: boost.expiresAt,
          icon: boostIconKey(boost.package.slug),
          placement: BOOST_PLACEMENTS[boost.package.slug] ?? "top",
        },
      });
      if (items.length >= take) {
        break;
      }
    }
    return items;
  }

  private async getActiveBoostMap(businessIds: string[], now: Date) {
    const map = new Map<string, HomeBoostInfo>();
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
      if (!best) {
        continue;
      }
      map.set(businessId, {
        id: best.id,
        slug: best.slug,
        label: best.label,
        expiresAt: best.expiresAt,
        icon: boostIconKey(best.slug),
        placement: BOOST_PLACEMENTS[best.slug] ?? "top",
      });
    }
    return map;
  }

  private async getDailyExclusiveSelection(now: Date) {
    const dayKey = this.tehranDayKey(now);
    const existing = await this.prisma.homeSectionDailySelection.findUnique({
      where: {
        sectionKey_dayKey: { sectionKey: "exclusive", dayKey },
      },
      include: {
        city: { select: { id: true, name: true, slug: true } },
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    if (existing) {
      return existing;
    }

    const pairs = await this.prisma.business.groupBy({
      by: ["cityId", "categoryId"],
      where: {
        deletedAt: null,
        status: BusinessStatus.ACTIVE,
        cityId: { not: null },
        categoryId: { not: null },
      },
    });
    const normalized = pairs
      .flatMap((pair) =>
        pair.cityId && pair.categoryId
          ? [{ cityId: pair.cityId, categoryId: pair.categoryId }]
          : [],
      )
      .sort((a, b) =>
        `${a.cityId}:${a.categoryId}`.localeCompare(
          `${b.cityId}:${b.categoryId}`,
        ),
      );
    if (normalized.length === 0) {
      return null;
    }
    const chosen = normalized[randomInt(normalized.length)];
    try {
      return await this.prisma.homeSectionDailySelection.create({
        data: {
          sectionKey: "exclusive",
          dayKey,
          cityId: chosen.cityId,
          categoryId: chosen.categoryId,
        },
        include: {
          city: { select: { id: true, name: true, slug: true } },
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    } catch {
      return this.prisma.homeSectionDailySelection.findUnique({
        where: {
          sectionKey_dayKey: { sectionKey: "exclusive", dayKey },
        },
        include: {
          city: { select: { id: true, name: true, slug: true } },
          category: { select: { id: true, name: true, slug: true } },
        },
      });
    }
  }

  private presentAdminSection(
    setting: HomeSectionSettingRecord,
    featuredPackage: FeaturedPackageRecord | null,
  ) {
    const featured = setting.key === BOOST_SLUGS.FEATURED;
    return {
      key: setting.key,
      title: setting.title,
      subtitle: setting.subtitle,
      isActive: setting.isActive,
      displayCount: featured
        ? Math.max(1, featuredPackage?.maxSlots ?? setting.displayCount)
        : setting.displayCount,
      sortOrder: setting.sortOrder,
      kind: this.sectionKind(setting.key),
      boostSlug:
        setting.key === "latest" || setting.key === "exclusive"
          ? null
          : setting.key,
      packageId: featured ? (featuredPackage?.id ?? null) : null,
      durationDays: featured ? (featuredPackage?.durationDays ?? null) : null,
      price: featured ? (featuredPackage?.price ?? null) : null,
      updatedAt: setting.updatedAt,
    };
  }

  private sectionKind(key: string) {
    if (key === "latest") return "latest";
    if (key === "exclusive") return "exclusive";
    if (key === BOOST_SLUGS.FEATURED) return "featured";
    return "boost";
  }

  private tehranDayKey(now: Date): string {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const value = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    return `${value("year")}-${value("month")}-${value("day")}`;
  }
}
