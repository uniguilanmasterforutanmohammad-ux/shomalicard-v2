import type { Metadata } from "next";
import { BusinessDirectory } from "@/components/business/business-directory";
import { Container } from "@/components/layout/container";
import { DirectoryFooter } from "@/components/layout/directory-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { BusinessCardData, CategoryData, CityData, Paginated } from "@/lib/api";
import { serverGet } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "کسب‌وکارها",
  description:
    "فهرست کامل کسب‌وکارهای فعال در شمالی‌کارت؛ جست‌وجو بر اساس شهر، دسته‌بندی و نام کسب‌وکار.",
  alternates: { canonical: "/businesses" },
};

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
  const [categories, cities] = await Promise.all([
    serverGet<CategoryData[]>("/categories"),
    serverGet<CityData[]>("/cities"),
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

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SiteHeader />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Container className="flex min-h-0 flex-1 flex-col py-4">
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
