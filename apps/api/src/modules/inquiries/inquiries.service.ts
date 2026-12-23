import { Injectable, Logger, NotFoundException, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../common/prisma/prisma.service";
import { Prisma } from "../../generated/prisma/client";
import { INQUIRY_CATALOG, type CatalogProvider } from "./inquiry-catalog";

const SECTION_DEFAULTS: Array<{
  key: string;
  name: string;
  services: string[];
}> = [
  { key: "identity", name: "استعلام هویتی", services: ["PersonInfo", "Shahkar"] },
  { key: "phone", name: "شماره‌های تماس تاییدشده", services: ["Shahkar"] },
  {
    key: "card",
    name: "کارت‌های بانکی تاییدشده",
    services: ["CardMatch", "CardToIban"],
  },
  { key: "license", name: "اعتبار مجوز شغلی", services: ["License"] },
];

export interface InquiryProviderView {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  baseUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  tokenConfigured: boolean;
  serviceCount: number;
  services: InquiryServiceView[];
}

export interface InquiryServiceView {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string | null;
  method: string;
  path: string;
  price: number;
  providerCost: number;
  isActive: boolean;
  sortOrder: number;
  fields: Array<{ name: string; type: string; required: boolean }>;
}

@Injectable()
export class InquiriesService implements OnModuleInit {
  private readonly logger = new Logger(InquiriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.syncCatalog();
      await this.syncSections();
    } catch (error) {
      this.logger.error(
        `Failed to sync inquiry catalog: ${(error as Error).message}`,
      );
    }
  }

  private async syncSections(): Promise<void> {
    // Seed the default section mapping only once. After that the mapping is
    // fully admin-managed, so removals must not be re-created on restart.
    const existing = await this.prisma.inquirySectionService.count();
    if (existing > 0) {
      return;
    }
    const data = SECTION_DEFAULTS.flatMap((section) =>
      section.services.map((serviceSlug, index) => ({
        sectionKey: section.key,
        serviceSlug,
        sortOrder: index + 1,
      })),
    );
    if (data.length > 0) {
      await this.prisma.inquirySectionService.createMany({
        data,
        skipDuplicates: true,
      });
    }
  }

  /**
   * Idempotently upserts providers and their service catalog. Admin-controlled
   * fields (price, isActive, sortOrder) are preserved on existing rows.
   */
  async syncCatalog(): Promise<void> {
    for (const [index, provider] of INQUIRY_CATALOG.entries()) {
      const baseUrl = this.resolveBaseUrl(provider);
      const row = await this.prisma.inquiryProvider.upsert({
        where: { slug: provider.slug },
        update: {
          name: provider.name,
          description: provider.description,
          baseUrl,
        },
        create: {
          slug: provider.slug,
          name: provider.name,
          description: provider.description,
          baseUrl,
          sortOrder: index + 1,
        },
      });

      for (const [serviceIndex, service] of provider.services.entries()) {
        const metadata = {
          fields: service.fields ?? [],
        } as unknown as Prisma.InputJsonValue;
        await this.prisma.inquiryService.upsert({
          where: {
            providerId_slug: { providerId: row.id, slug: service.slug },
          },
          update: {
            name: service.name,
            description: service.description ?? null,
            category: service.category ?? null,
            method: service.method,
            path: service.path,
            providerCost: service.providerCost ?? 0,
            metadata,
          },
          create: {
            providerId: row.id,
            slug: service.slug,
            name: service.name,
            description: service.description ?? null,
            category: service.category ?? null,
            method: service.method,
            path: service.path,
            providerCost: service.providerCost ?? 0,
            sortOrder: serviceIndex + 1,
            metadata,
          },
        });
      }
    }
  }

  async listForAdmin(): Promise<InquiryProviderView[]> {
    const providers = await this.prisma.inquiryProvider.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        services: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        },
      },
    });

    const catalogBySlug = new Map<string, CatalogProvider>(
      INQUIRY_CATALOG.map((provider) => [provider.slug, provider]),
    );

    return providers.map((provider) => {
      const catalog = catalogBySlug.get(provider.slug);
      return {
        id: provider.id,
        slug: provider.slug,
        name: provider.name,
        description: provider.description,
        baseUrl: provider.baseUrl,
        isActive: provider.isActive,
        sortOrder: provider.sortOrder,
        tokenConfigured: catalog
          ? this.isTokenConfigured(catalog)
          : false,
        serviceCount: provider.services.length,
        services: provider.services.map((service) => {
          const metadata = (service.metadata ?? {}) as {
            fields?: InquiryServiceView["fields"];
          };
          return {
            id: service.id,
            slug: service.slug,
            name: service.name,
            description: service.description,
            category: service.category,
            method: service.method,
            path: service.path,
            price: service.price,
            providerCost: service.providerCost,
            isActive: service.isActive,
            sortOrder: service.sortOrder,
            fields: metadata.fields ?? [],
          };
        }),
      };
    });
  }

  async updateService(
    id: string,
    input: { price?: number; isActive?: boolean; sortOrder?: number },
  ) {
    const existing = await this.prisma.inquiryService.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException("سرویس استعلام یافت نشد");
    }
    const service = await this.prisma.inquiryService.update({
      where: { id },
      data: {
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined
          ? { sortOrder: input.sortOrder }
          : {}),
      },
    });
    return {
      id: service.id,
      price: service.price,
      isActive: service.isActive,
      sortOrder: service.sortOrder,
    };
  }

  async updateProvider(
    id: string,
    input: { isActive?: boolean; sortOrder?: number },
  ) {
    const existing = await this.prisma.inquiryProvider.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException("سرویس‌دهنده استعلام یافت نشد");
    }
    const provider = await this.prisma.inquiryProvider.update({
      where: { id },
      data: {
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.sortOrder !== undefined
          ? { sortOrder: input.sortOrder }
          : {}),
      },
    });
    return {
      id: provider.id,
      isActive: provider.isActive,
      sortOrder: provider.sortOrder,
    };
  }

  async listSections() {
    const [rows, services] = await Promise.all([
      this.prisma.inquirySectionService.findMany({
        orderBy: [{ sectionKey: "asc" }, { sortOrder: "asc" }],
      }),
      this.prisma.inquiryService.findMany({
        include: { provider: { select: { slug: true, name: true } } },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);
    const serviceBySlug = new Map(
      services.map((service) => [service.slug, service]),
    );
    return SECTION_DEFAULTS.map((section) => {
      const mapped = rows.filter((row) => row.sectionKey === section.key);
      return {
        key: section.key,
        name: section.name,
        services: mapped.map((row) => {
          const service = serviceBySlug.get(row.serviceSlug);
          return {
            id: row.id,
            slug: row.serviceSlug,
            name: service?.name ?? row.serviceSlug,
            provider: service?.provider.name ?? null,
          };
        }),
      };
    });
  }

  async addSectionService(sectionKey: string, serviceSlug: string) {
    if (!SECTION_DEFAULTS.some((section) => section.key === sectionKey)) {
      throw new NotFoundException("بخش استعلام یافت نشد");
    }
    const service = await this.prisma.inquiryService.findFirst({
      where: { slug: serviceSlug },
      select: { id: true },
    });
    if (!service) {
      throw new NotFoundException("سرویس استعلام یافت نشد");
    }
    const max = await this.prisma.inquirySectionService.aggregate({
      where: { sectionKey },
      _max: { sortOrder: true },
    });
    const row = await this.prisma.inquirySectionService.upsert({
      where: {
        sectionKey_serviceSlug: { sectionKey, serviceSlug },
      },
      update: {},
      create: {
        sectionKey,
        serviceSlug,
        sortOrder: (max._max.sortOrder ?? 0) + 1,
      },
    });
    return { id: row.id, sectionKey, serviceSlug };
  }

  async removeSectionService(id: string) {
    const row = await this.prisma.inquirySectionService.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!row) {
      throw new NotFoundException("استعلام این بخش یافت نشد");
    }
    await this.prisma.inquirySectionService.delete({ where: { id } });
    return { id };
  }

  private resolveBaseUrl(provider: CatalogProvider): string {
    const value = this.config.get<string>(`inquiry.${provider.slug}BaseUrl`);
    return (value ?? provider.baseUrlFallback).trim();
  }

  private isTokenConfigured(provider: CatalogProvider): boolean {
    const configKey = provider.slug === "apiir" ? "apiirToken" : "zohalToken";
    const value = this.config.get<string>(`inquiry.${configKey}`);
    return Boolean(value && value.trim().length > 0);
  }
}
