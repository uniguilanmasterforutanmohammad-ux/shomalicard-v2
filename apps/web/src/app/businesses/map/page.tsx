import type { Metadata } from "next";
import { BusinessMapExplorer } from "@/components/business/business-map-explorer";
import { Container } from "@/components/layout/container";
import { DirectoryFooter } from "@/components/layout/directory-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type {
  CategoryData,
  CityData,
  MapBusinessData,
} from "@/lib/api";
import { serverGet } from "@/lib/server-api";

const MAP_TITLE = "نقشهٔ کسب‌وکارها";
const MAP_DESCRIPTION =
  "کسب‌وکارهای شمالی‌کارت را روی نقشه ببینید و بر اساس شهر، دسته‌بندی و نام جست‌وجو کنید.";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    city?: string;
    search?: string;
  }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const [categories, cities] = await Promise.all([
    params.category
      ? serverGet<CategoryData[]>("/categories")
      : Promise.resolve(null),
    params.city ? serverGet<CityData[]>("/cities") : Promise.resolve(null),
  ]);
  const cityName = cities?.find((item) => item.slug === params.city)?.name;
  const categoryName = categories?.find(
    (item) => item.slug === params.category,
  )?.name;
  const parts: string[] = [];
  if (categoryName) parts.push(categoryName);
  if (cityName) parts.push(`در ${cityName}`);
  const title =
    parts.length > 0 ? `${MAP_TITLE} ${parts.join(" ")}` : MAP_TITLE;
  const description =
    parts.length > 0
      ? `کسب‌وکارهای ${parts.join(" ")} را روی نقشهٔ شمالی‌کارت ببینید.`
      : MAP_DESCRIPTION;

  const query = new URLSearchParams();
  if (params.category) query.set("category", params.category);
  if (params.city) query.set("city", params.city);
  const canonical = query.toString()
    ? `/businesses/map?${query.toString()}`
    : "/businesses/map";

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

export default async function BusinessesMapPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    city?: string;
    search?: string;
  }>;
}) {
  const params = await searchParams;
  const [categories, cities] = await Promise.all([
    serverGet<CategoryData[]>("/categories"),
    serverGet<CityData[]>("/cities"),
  ]);

  const query = new URLSearchParams({ limit: "800" });
  const cityId = cities?.find((item) => item.slug === params.city)?.id;
  const categoryId = categories?.find(
    (item) => item.slug === params.category,
  )?.id;
  if (cityId) query.set("cityId", cityId);
  if (categoryId) query.set("categoryId", categoryId);
  if (params.search) query.set("search", params.search);

  const initialItems = await serverGet<MapBusinessData[]>(
    `/businesses/map?${query.toString()}`,
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SiteHeader />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Container className="flex min-h-0 flex-1 flex-col pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-4">
          <BusinessMapExplorer
            cities={cities ?? []}
            categories={categories ?? []}
            initialItems={initialItems ?? []}
            initialSearch={params.search ?? ""}
            initialCity={params.city ?? ""}
            initialCategory={params.category ?? ""}
          />
        </Container>
      </main>
      <DirectoryFooter />
    </div>
  );
}
