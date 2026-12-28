import type { Metadata } from "next";
import { headers } from "next/headers";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { FeedClient } from "@/components/posts/feed-client";
import type {
  BusinessCardData,
  FeedPostsResponse,
  Paginated,
} from "@/lib/api";
import {
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
  postPath,
  truncateText,
} from "@/lib/seo";
import { serverGet } from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site";
import { jsonLdScript } from "@/lib/json-ld";

const FEED_TITLE = "فید کسب‌وکارها";
const FEED_DESCRIPTION =
  "آخرین پست‌ها، خدمات و اخبار کسب‌وکارهای فعال در شمالی‌کارت؛ دنبال کردن کسب‌وکارها، پسندیدن، نظر دادن و اشتراک‌گذاری مطالب.";

export const metadata: Metadata = {
  title: FEED_TITLE,
  description: FEED_DESCRIPTION,
  alternates: { canonical: "/feed" },
  openGraph: {
    type: "website",
    title: FEED_TITLE,
    description: FEED_DESCRIPTION,
    url: "/feed",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: FEED_TITLE,
    description: FEED_DESCRIPTION,
  },
};

export default async function FeedPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const [feed, businesses] = await Promise.all([
    serverGet<FeedPostsResponse>("/feed/posts?tab=all&page=1&pageSize=10"),
    serverGet<Paginated<BusinessCardData>>("/businesses?page=1&pageSize=5"),
  ]);
  const items = feed?.items ?? [];
  const siteUrl = getSiteUrl();
  const itemListJsonLd = buildItemListJsonLd(
    items.map((post) => ({
      name: `${post.business.name}: ${truncateText(post.content, 80)}`,
      path: postPath(post.id),
      image: post.images[0] ?? post.business.logoUrl ?? null,
    })),
    FEED_TITLE,
    siteUrl,
  );
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "صفحه اصلی", path: "/" },
      { name: FEED_TITLE, path: "/feed" },
    ],
    siteUrl,
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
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
        <FeedClient
          initialPosts={items}
          initialTotal={feed?.total ?? 0}
          initialSuggested={businesses?.items ?? []}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
