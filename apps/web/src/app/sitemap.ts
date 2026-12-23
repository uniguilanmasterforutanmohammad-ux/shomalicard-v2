import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface SitemapData {
  businesses: Array<{
    slug: string;
    publicCode: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  categories: Array<{ slug: string; updatedAt?: string }>;
  cities: Array<{ slug: string; updatedAt?: string }>;
  posts?: Array<{
    id: string;
    updatedAt?: string;
    publishedAt?: string | null;
  }>;
}

async function fetchSitemapData(): Promise<SitemapData | null> {
  const apiUrl = process.env.API_URL ?? "http://localhost:4000";
  try {
    const response = await fetch(`${apiUrl}/api/seo/sitemap`, {
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    const json = (await response.json()) as {
      success: boolean;
      data?: SitemapData;
    };
    return json.success ? (json.data ?? null) : null;
  } catch {
    return null;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();
  const data = await fetchSitemapData();

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/businesses`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/feed`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/business-cards`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/login`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/register`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  for (const category of data?.categories ?? []) {
    entries.push({
      url: `${siteUrl}/businesses?category=${encodeURIComponent(category.slug)}`,
      lastModified: category.updatedAt
        ? new Date(category.updatedAt)
        : undefined,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const city of data?.cities ?? []) {
    entries.push({
      url: `${siteUrl}/businesses?city=${encodeURIComponent(city.slug)}`,
      lastModified: city.updatedAt ? new Date(city.updatedAt) : undefined,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const business of data?.businesses ?? []) {
    const code = encodeURIComponent(business.publicCode ?? business.slug);
    const lastModified = new Date(business.updatedAt ?? business.createdAt);
    entries.push(
      {
        url: `${siteUrl}/businesses/${code}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.8,
      },
      {
        url: `${siteUrl}/businesses/${code}/card`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.6,
      },
      {
        url: `${siteUrl}/businesses/${code}/links`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.5,
      },
    );
  }

  for (const post of data?.posts ?? []) {
    const lastModified = new Date(
      post.updatedAt ?? post.publishedAt ?? now,
    );
    entries.push({
      url: `${siteUrl}/posts/${encodeURIComponent(post.id)}`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.7,
    });
  }

  return entries;
}
