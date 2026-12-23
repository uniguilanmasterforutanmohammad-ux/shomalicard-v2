import type { BusinessDetailData, BusinessPostData } from "@/lib/api";
import { getSiteUrl } from "@/lib/site";

export function absoluteUrl(path: string, siteUrl = getSiteUrl()): string {
  if (/^https?:\/\//.test(path)) {
    return path;
  }
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function truncateText(text: string, max = 160): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= max) {
    return normalized;
  }
  return `${normalized.slice(0, max - 1).trimEnd()}…`;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbJsonLd(
  items: BreadcrumbItem[],
  siteUrl = getSiteUrl(),
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, siteUrl),
    })),
  };
}

export interface ItemListEntry {
  name: string;
  path: string;
  image?: string | null;
}

export function buildItemListJsonLd(
  entries: ItemListEntry[],
  name?: string,
  siteUrl = getSiteUrl(),
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    ...(name ? { name } : {}),
    numberOfItems: entries.length,
    itemListElement: entries.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(entry.path, siteUrl),
      name: entry.name,
      ...(entry.image ? { image: entry.image } : {}),
    })),
  };
}

export function postPath(postId: string): string {
  return `/posts/${encodeURIComponent(postId)}`;
}

export function businessPath(business: {
  slug: string;
  publicCode?: string | null;
}): string {
  return `/businesses/${encodeURIComponent(business.publicCode ?? business.slug)}`;
}

export function buildPostJsonLd(
  post: BusinessPostData,
  siteUrl = getSiteUrl(),
) {
  const postUrl = absoluteUrl(postPath(post.id), siteUrl);
  const businessUrl = absoluteUrl(businessPath(post.business), siteUrl);
  const images =
    post.images.length > 0
      ? post.images
      : post.business.logoUrl
        ? [post.business.logoUrl]
        : undefined;
  const published = post.publishedAt ?? post.createdAt;
  return {
    "@context": "https://schema.org",
    "@type": "SocialMediaPosting",
    "@id": postUrl,
    url: postUrl,
    headline: truncateText(post.content, 110),
    articleBody: post.content,
    inLanguage: "fa-IR",
    datePublished: published,
    dateModified: post.updatedAt ?? published,
    image: images,
    author: {
      "@type": "Organization",
      name: post.business.name,
      url: businessUrl,
      ...(post.business.logoUrl ? { logo: post.business.logoUrl } : {}),
    },
    publisher: {
      "@type": "Organization",
      name: post.business.name,
      url: businessUrl,
      ...(post.business.logoUrl ? { logo: post.business.logoUrl } : {}),
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": postUrl },
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: post.likeCount,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: post.commentCount,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/ShareAction",
        userInteractionCount: post.shareCount,
      },
    ],
  };
}

export function buildBusinessJsonLd(
  business: BusinessDetailData,
  siteUrl = getSiteUrl(),
) {
  const url = absoluteUrl(businessPath(business), siteUrl);
  const sameAs = Object.values(business.socialLinks ?? {}).filter(
    (value): value is string => Boolean(value),
  );
  const images = [business.coverUrl, business.logoUrl].filter(
    (value): value is string => Boolean(value),
  );
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": url,
    name: business.name,
    description: business.description ?? undefined,
    image: images.length > 0 ? images : undefined,
    logo: business.logoUrl ?? undefined,
    telephone: business.phone ?? undefined,
    url,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    address: business.address
      ? {
          "@type": "PostalAddress",
          streetAddress: business.address,
          addressLocality: business.city?.name,
          addressCountry: "IR",
        }
      : business.city?.name
        ? {
            "@type": "PostalAddress",
            addressLocality: business.city.name,
            addressCountry: "IR",
          }
        : undefined,
    areaServed: business.city
      ? { "@type": "City", name: business.city.name }
      : undefined,
    knowsAbout: business.category ? [business.category.name] : undefined,
    dateModified: business.updatedAt ?? undefined,
    aggregateRating:
      business.reviewCount && business.reviewCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: business.ratingAverage ?? 0,
            reviewCount: business.reviewCount,
          }
        : undefined,
  };
}
