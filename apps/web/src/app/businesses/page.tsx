import type { Metadata } from "next";
import { headers } from "next/headers";
import { BusinessDirectory } from "@/components/business/business-directory";
import { Container } from "@/components/layout/container";
import { DirectoryFooter } from "@/components/layout/directory-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { BusinessCardData, CategoryData, CityData, Paginated } from "@/lib/api";
import {
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
  businessPath,
} from "@/lib/seo";
import { serverGet, serverGetPublic } from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site";
import { jsonLdScript } from "@/lib/json-ld";

const BUSINESSES_TITLE = "کسب‌وکارها";
const BUSINESSES_DESCRIPTION =
  "فهرست کامل کسب‌وکارهای فعال در شمالی‌کارت؛ جست‌وجو بر اساس شهر، دسته‌بندی و نام کسب‌وکار.";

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
    parts.length > 0
      ? `${BUSINESSES_TITLE} ${parts.join(" ")}`
      : BUSINESSES_TITLE;
  const description =
    parts.length > 0
      ? `فهرست کسب‌وکارهای ${parts.join(" ")} در شمالی‌کارت؛ مشاهده اطلاعات تماس، آدرس، نظرات و پست‌های کسب‌وکار.`
      : BUSINESSES_DESCRIPTION;

  const query = new URLSearchParams();
  if (params.category) query.set("category", params.category);
  if (params.city) query.set("city", params.city);
  if (params.sort) query.set("sort", params.sort);
  const canonical = query.toString()
    ? `/businesses?${query.toString()}`
    : "/businesses";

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

export default async function BusinessesPage({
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
      path: businessPath(business),
      image: business.logoUrl ?? business.coverUrl ?? null,
    })),
    BUSINESSES_TITLE,
    siteUrl,
  );
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "صفحه اصلی", path: "/" },
      { name: BUSINESSES_TITLE, path: "/businesses" },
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
            mode="business"
            basePath="/businesses"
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
