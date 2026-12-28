# SEO & AI Discoverability

All public surfaces — businesses, the business directory, the feed and business
posts — are server-rendered with metadata, structured data (JSON-LD) and
crawlable content so search engines and AI agents can index them.

## Principles

- **Server-rendered content:** `/businesses`, `/businesses/[slug]`, `/feed` and
  `/posts/[id]` are server components. Post content and business posts are
  fetched on the server (`serverGet`) so they appear in the initial HTML.
- **Self-referencing canonicals:** filtered directory pages
  (`/businesses?city=…&category=…`, `/business-cards?…`) canonicalize to
  themselves; search-result pages (`?search=…`) are `noindex, follow`.
- **RTL/Persian:** `<html lang="fa" dir="rtl">`; numbers rendered with `fa()`.
- **Private panels stay closed:** `robots.ts` disallows `/admin/`,
  `/dashboard/`, `/business/`, `/store/`, `/my/` and `/api/`.

## Structured Data (JSON-LD)

| Surface | Types |
|---|---|
| `/` | `WebSite` + `SearchAction` |
| `/businesses`, `/business-cards` | `ItemList` + `BreadcrumbList` |
| `/businesses/[slug]` | `LocalBusiness` (address, areaServed, knowsAbout, aggregateRating, sameAs, dateModified) + `BreadcrumbList` |
| `/feed` | `ItemList` of posts + `BreadcrumbList` |
| `/posts/[id]` | `SocialMediaPosting` (author/publisher = business, image, dates, `interactionStatistic` for likes/comments/shares) + `BreadcrumbList` |

Helpers live in `apps/web/src/lib/seo.ts` (`buildBusinessJsonLd`,
`buildPostJsonLd`, `buildItemListJsonLd`, `buildBreadcrumbJsonLd`).

## Sitemap & Robots

- `GET /api/seo/sitemap` returns active businesses, categories, cities and
  approved posts.
- `apps/web/src/app/sitemap.ts` emits `/`, `/feed`, `/businesses`,
  `/business-cards`, category/city filters, business profile/card/links pages
  and every approved post (`/posts/:id`).
- `apps/web/src/app/robots.ts` allows all crawlers (including AI crawlers such
  as `GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`) on public routes
  and references the sitemap.

## AI-friendly Summary

- `apps/web/src/app/llms.txt/route.ts` serves a concise Markdown overview
  (main pages, post URLs, sitemap, language/RTL notes, closed panels).
- The root layout links it via
  `<link rel="alternate" type="text/plain" href="/llms.txt">`.

## Metadata

- Root layout sets `metadataBase`, title template, default OpenGraph/Twitter
  (including `og:image`/`twitter:image` = `/og-image.png`, 1200×630) and
  `robots` (large image previews, unlimited snippets). The image is generated
  by `scripts/generate-og-image.mjs` and committed at
  `apps/web/public/og-image.png`.
- Business pages expose title, description, canonical, OpenGraph and Twitter
  cards; post pages expose `article` OpenGraph metadata with images and
  published/modified times.
