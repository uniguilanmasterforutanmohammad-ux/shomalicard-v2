import type { Metadata } from "next";
import { BusinessMapExplorer } from "@/components/business/business-map-explorer";
import { Container } from "@/components/layout/container";
import { DirectoryFooter } from "@/components/layout/directory-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { CategoryData, CityData } from "@/lib/api";
import { serverGet } from "@/lib/server-api";

const MAP_TITLE = "نقشهٔ کسب‌وکارها";
const MAP_DESCRIPTION =
  "کسب‌وکارهای شمالی‌کارت را روی نقشه ببینید و بر اساس شهر، دسته‌بندی و نام جست‌وجو کنید.";

export const metadata: Metadata = {
  title: MAP_TITLE,
  description: MAP_DESCRIPTION,
  alternates: { canonical: "/businesses/map" },
  openGraph: {
    type: "website",
    title: MAP_TITLE,
    description: MAP_DESCRIPTION,
    url: "/businesses/map",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: MAP_TITLE,
    description: MAP_DESCRIPTION,
  },
};

export default async function BusinessesMapPage() {
  const [categories, cities] = await Promise.all([
    serverGet<CategoryData[]>("/categories"),
    serverGet<CityData[]>("/cities"),
  ]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SiteHeader />
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
        <Container className="flex min-h-0 flex-1 flex-col pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-4">
          <BusinessMapExplorer
            cities={cities ?? []}
            categories={categories ?? []}
          />
        </Container>
      </main>
      <DirectoryFooter />
    </div>
  );
}
