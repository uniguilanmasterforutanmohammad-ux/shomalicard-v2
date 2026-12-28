import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { BackToListButton } from "@/components/business/back-to-list-button";
import { BusinessProfileCard } from "@/components/business/business-profile-card";
import { BusinessReviews } from "@/components/business/business-reviews";
import { BusinessPostsSection } from "@/components/posts/business-posts-section";
import { Container } from "@/components/layout/container";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { BusinessDetailData, FeedPostsResponse } from "@/lib/api";
import {
  buildBreadcrumbJsonLd,
  buildBusinessJsonLd,
} from "@/lib/seo";
import { serverGet } from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site";
import { jsonLdScript } from "@/lib/json-ld";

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
  const images =
    business.coverUrl || business.logoUrl
      ? [business.coverUrl ?? business.logoUrl ?? ""]
      : undefined;
  return {
    title: business.name,
    description,
    alternates: { canonical: `/businesses/${code}` },
    openGraph: {
      type: "website",
      title: business.name,
      description,
      url: `/businesses/${code}`,
      locale: "fa_IR",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: business.name,
      description,
      images,
    },
  };
}

export default async function BusinessDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const business = await serverGet<BusinessDetailData>(
    `/businesses/${slug}?view=business`,
  );
  if (!business) {
    notFound();
  }
  const code = business.publicCode ?? slug;
  const siteUrl = getSiteUrl();
  const posts = await serverGet<FeedPostsResponse>(
    `/businesses/${encodeURIComponent(code)}/posts?page=1&pageSize=6`,
  );
  const businessJsonLd = buildBusinessJsonLd(business, siteUrl);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "صفحه اصلی", path: "/" },
      { name: "کسب‌وکارها", path: "/businesses" },
      { name: business.name, path: `/businesses/${encodeURIComponent(code)}` },
    ],
    siteUrl,
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Container className="py-8">
          <script
            type="application/ld+json"
            nonce={nonce}
            dangerouslySetInnerHTML={{
              __html: jsonLdScript(businessJsonLd),
            }}
          />
          <script
            type="application/ld+json"
            nonce={nonce}
            dangerouslySetInnerHTML={{
              __html: jsonLdScript(breadcrumbJsonLd),
            }}
          />
          <div className="mb-4">
            <BackToListButton fallback="/businesses" />
          </div>
          <BusinessProfileCard
            business={business}
            titleAs="h1"
            showProfileLink={false}
          />
          <BusinessPostsSection
            businessCode={code}
            initialPosts={posts?.items ?? []}
            initialTotal={posts?.total ?? 0}
          />
          <BusinessReviews businessCode={code} />
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}
