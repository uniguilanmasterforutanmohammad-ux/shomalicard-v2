import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PostDetailClient } from "@/components/posts/post-detail-client";
import type { BusinessPostData } from "@/lib/api";
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildPostJsonLd,
  postPath,
  truncateText,
} from "@/lib/seo";
import { serverGet } from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site";
import { jsonLdScript } from "@/lib/json-ld";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await serverGet<BusinessPostData>(
    `/posts/${encodeURIComponent(id)}`,
  );
  if (!post) {
    return { title: "پست یافت نشد" };
  }
  const description = truncateText(post.content, 160);
  const title = `${post.business.name} | ${truncateText(post.content, 60)}`;
  const images =
    post.images.length > 0
      ? post.images
      : post.business.logoUrl
        ? [post.business.logoUrl]
        : undefined;
  const published = post.publishedAt ?? post.createdAt;
  return {
    title,
    description,
    alternates: { canonical: postPath(post.id) },
    openGraph: {
      type: "article",
      title,
      description,
      url: postPath(post.id),
      siteName: post.business.name,
      locale: "fa_IR",
      publishedTime: published,
      modifiedTime: post.updatedAt ?? published,
      authors: [post.business.name],
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images,
    },
  };
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const post = await serverGet<BusinessPostData>(
    `/posts/${encodeURIComponent(id)}`,
  );
  if (!post) {
    notFound();
  }
  const siteUrl = getSiteUrl();
  const postJsonLd = buildPostJsonLd(post, siteUrl);
  const businessCode = post.business.publicCode ?? post.business.slug;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "صفحه اصلی", path: "/" },
      { name: "فید کسب‌وکارها", path: "/feed" },
      { name: post.business.name, path: `/businesses/${encodeURIComponent(businessCode)}` },
      { name: truncateText(post.content, 60), path: postPath(post.id) },
    ],
    siteUrl,
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Container className="max-w-2xl py-6">
          <script
            type="application/ld+json"
            nonce={nonce}
            dangerouslySetInnerHTML={{ __html: jsonLdScript(postJsonLd) }}
          />
          <script
            type="application/ld+json"
            nonce={nonce}
            dangerouslySetInnerHTML={{
              __html: jsonLdScript(breadcrumbJsonLd),
            }}
          />
          <Link
            href="/feed"
            className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="size-4" />
            بازگشت به فید
          </Link>
          <article aria-label={post.business.name}>
            <PostDetailClient initialPost={post} />
          </article>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            <a
              href={absoluteUrl(postPath(post.id), siteUrl)}
              className="hover:underline"
            >
              لینک مستقیم این پست
            </a>
          </p>
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}
