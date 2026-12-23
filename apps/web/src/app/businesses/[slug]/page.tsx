import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackToListButton } from "@/components/business/back-to-list-button";
import { BusinessProfileCard } from "@/components/business/business-profile-card";
import { BusinessReviews } from "@/components/business/business-reviews";
import { BusinessPostsSection } from "@/components/posts/business-posts-section";
import { Container } from "@/components/layout/container";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { BusinessDetailData } from "@/lib/api";
import { serverGet } from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const business = await serverGet<BusinessDetailData>(
    `/businesses/${slug}?view=business`,
  );
  if (!business) {
    return { title: "کسب‌وکار یافت نشد" };
  }
  const code = business.publicCode ?? slug;
  const description =
    business.description ??
    `${business.name}${business.category ? ` در دسته ${business.category.name}` : ""}${business.city ? ` — ${business.city.name}` : ""} در شمالی‌کارت`;
  return {
    title: business.name,
    description,
    alternates: { canonical: `/businesses/${code}` },
    openGraph: {
      type: "website",
      title: business.name,
      description,
      url: `/businesses/${code}`,
      images:
        business.coverUrl || business.logoUrl
          ? [business.coverUrl ?? business.logoUrl ?? ""]
          : undefined,
    },
  };
}

export default async function BusinessDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await serverGet<BusinessDetailData>(
    `/businesses/${slug}?view=business`,
  );
  if (!business) {
    notFound();
  }
  const code = business.publicCode ?? slug;
  const siteUrl = getSiteUrl();
  const sameAs = Object.values(business.socialLinks ?? {}).filter(
    (value): value is string => Boolean(value),
  );
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: business.name,
    description: business.description ?? undefined,
    image: business.logoUrl ?? business.coverUrl ?? undefined,
    telephone: business.phone ?? undefined,
    url: `${siteUrl}/businesses/${encodeURIComponent(code)}`,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    address: business.address
      ? {
          "@type": "PostalAddress",
          streetAddress: business.address,
          addressLocality: business.city?.name,
        }
      : business.city?.name
        ? {
            "@type": "PostalAddress",
            addressLocality: business.city.name,
          }
        : undefined,
    aggregateRating:
      business.reviewCount && business.reviewCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: business.ratingAverage ?? 0,
            reviewCount: business.reviewCount,
          }
        : undefined,
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Container className="py-8">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
          <div className="mb-4">
            <BackToListButton fallback="/businesses" />
          </div>
          <BusinessProfileCard
            business={business}
            titleAs="h1"
            showProfileLink={false}
          />
          <BusinessPostsSection businessCode={code} />
          <BusinessReviews businessCode={code} />
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}
