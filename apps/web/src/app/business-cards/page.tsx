import type { Metadata } from "next";
import { headers } from "next/headers";
import { BusinessDirectory } from "@/components/business/business-directory";
import { Container } from "@/components/layout/container";
import { DirectoryFooter } from "@/components/layout/directory-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type {
  BusinessCardData,
  CategoryData,
  CityData,
  Paginated,
} from "@/lib/api";
import {
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
  businessPath,
} from "@/lib/seo";
import { serverGet, serverGetPublic } from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site";
import { jsonLdScript } from "@/lib/json-ld";

const CARDS_TITLE = "کارت ویزیت‌ها";
const CARDS_DESCRIPTION =
  "کارت ویزیت دیجیتال کسب‌وکارهای فعال در شمالی‌کارت؛ مشاهده و جست‌وجوی سریع.";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    city?: string;
    search?: string;
    sort?: string;
  }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const [categories, cities] = await Promise.all([
    params.category
      ? serverGetPublic<CategoryData[]>("/categories")
      : Promise.resolve(null),
    params.city ? serverGetPublic<CityData[]>("/cities") : Promise.resolve(null),
  ]);
  const cityName = cities?.find((item) => item.slug === params.city)?.name;
  const categoryName = categories?.find(
    (item) => item.slug === params.category,
  )?.name;
  const parts: string[] = [];
  if (categoryName) parts.push(categoryName);
  if (cityName) parts.push(`در ${cityName}`);
  const title =
    parts.length > 0 ? `${CARDS_TITLE} ${parts.join(" ")}` : CARDS_TITLE;
  const description =
    parts.length > 0
      ? `کارت ویزیت دیجیتال کسب‌وکارهای ${parts.join(" ")} در شمالی‌کارت؛ مشاهده و جست‌وجوی سریع.`
      : CARDS_DESCRIPTION;

  const query = new URLSearchParams();
  if (params.category) query.set("category", params.category);
  if (params.city) query.set("city", params.city);
  if (params.sort) query.set("sort", params.sort);
  const canonical = query.toString()
    ? `/business-cards?${query.toString()}`
    : "/business-cards";

  return {
    title,
    description,
    alternates: { canonical },
    robots: params.search ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
      locale: "fa_IR",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function BusinessCardsPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    city?: string;
    search?: string;
    sort?: string;
  }>;
}) {
  const params = await searchParams;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const [categories, cities] = await Promise.all([
    serverGetPublic<CategoryData[]>("/categories"),
    serverGetPublic<CityData[]>("/cities"),
  ]);

  const query = new URLSearchParams({ page: "1", pageSize: "10" });
  if (params.category) query.set("category", params.category);
  if (params.city) query.set("city", params.city);
  if (params.search) query.set("search", params.search);
  if (params.sort) query.set("sort", params.sort);

  const businesses = await serverGet<Paginated<BusinessCardData>>(
    `/businesses?${query.toString()}`,
  );
  const items = businesses?.items ?? [];
  const siteUrl = getSiteUrl();
  const itemListJsonLd = buildItemListJsonLd(
    items.map((business) => ({
      name: business.name,
      path: `${businessPath(business)}/card`,
      image: business.logoUrl ?? business.coverUrl ?? null,
    })),
    CARDS_TITLE,
    siteUrl,
  );
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "صفحه اصلی", path: "/" },
      { name: CARDS_TITLE, path: "/business-cards" },
    ],
    siteUrl,
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SiteHeader />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: jsonLdScript(itemListJsonLd) }}
        />
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(breadcrumbJsonLd),
          }}
        />
        <Container className="flex min-h-0 flex-1 flex-col pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-4">
          <BusinessDirectory
            mode="card"
            basePath="/business-cards"
            initialItems={items}
            initialTotal={businesses?.total ?? 0}
            initialTopAds={businesses?.topAds ?? []}
            initialHasMore={
              businesses?.hasMore ??
              items.length < (businesses?.total ?? 0)
            }
            categories={categories ?? []}
            cities={cities ?? []}
            initialSearch={params.search ?? ""}
            initialCity={params.city ?? ""}
            initialCategory={params.category ?? ""}
            initialSort={params.sort}
          />
        </Container>
      </main>
      <DirectoryFooter />
    </div>
  );
}
