import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackToListButton } from "@/components/business/back-to-list-button";
import { BusinessCardVisual } from "@/components/business/business-card-visual";
import { ShareCardBox } from "@/components/business/share-card-box";
import type { BusinessDetailData } from "@/lib/api";
import { serverGet } from "@/lib/server-api";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const business = await serverGet<BusinessDetailData>(
    `/businesses/${slug}?view=card`,
  );
  if (!business) {
    return { title: "کارت ویزیت یافت نشد" };
  }
  const code = business.publicCode ?? slug;
  return {
    title: `کارت ویزیت ${business.name}`,
    description:
      business.description ?? `کارت ویزیت دیجیتال ${business.name} در شمالی‌کارت`,
    alternates: { canonical: `/businesses/${code}/card` },
  };
}

export default async function BusinessCardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await serverGet<BusinessDetailData>(
    `/businesses/${slug}?view=card`,
  );
  if (!business) {
    notFound();
  }
  const code = business.publicCode ?? slug;

  return (
    <main className="min-h-dvh bg-muted/40 px-4 py-6">
      <div className="mx-auto w-full max-w-sm space-y-4">
        <BackToListButton fallback="/business-cards" />
        <BusinessCardVisual business={business} titleAs="h1" />
        <ShareCardBox path={`/businesses/${code}/card`} />
      </div>
    </main>
  );
}
