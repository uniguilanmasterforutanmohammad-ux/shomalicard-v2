# Business Posts & Feed

Businesses can publish LinkedIn-style posts to promote their services. Posts
belong to a single business, appear in a public feed, and support following,
liking, commenting, sharing and bookmarking.

## Data Model

- `BusinessPost` — content, optional `images` (JSON array of URLs), `status`
  (`DRAFT | PENDING | APPROVED | REJECTED | ARCHIVED`), `publishedAt`,
  review metadata and denormalized `likeCount`, `commentCount`, `shareCount`,
  `viewCount`. Soft-deleted via `deletedAt`.
- `BusinessPostLike` — unique `[postId, userId]`.
- `BusinessPostComment` — `body`, moderation `status` (`VISIBLE | HIDDEN`),
  soft-deleted via `deletedAt`.
- `BusinessPostShare` — optional user and `channel` (`link`, `telegram`,
  `whatsapp`, `copy`).
- `BusinessPostBookmark` — unique `[postId, userId]`.
- `BusinessFollow` — unique `[businessId, userId]`.
- `BusinessPostSetting` — single row (`id = "global"`) with module toggles:
  `isEnabled`, `autoApprove`, `allowImages`, `maxImages`, `maxImageSizeKb`,
  `maxContentLength`, `allowComments`, `allowShares`.
- `StorePackage.postingEnabled` — per-subscription flag that grants access to
  the posts module.

## Eligibility

Creating/editing posts requires **both**:

1. `BusinessPostSetting.isEnabled === true` (admin global toggle), and
2. the business's active subscription package has `postingEnabled === true`.

The acting user must also hold the delegated permission `POSTS_MANAGE` (the
owner always has all permissions). Admins can enable the module for any package
(free, professional, …) from the admin packages screen.

## Post Lifecycle

- New posts are `PENDING` unless `autoApprove` is enabled, in which case they
  become `APPROVED` immediately and receive `publishedAt`.
- Editing a post re-submits it for review (`PENDING`) unless `autoApprove` is
  on; the rejection reason is cleared.
- Admins approve or reject posts from `/admin/posts` or the central
  `/admin/approvals?type=post` queue. Rejection stores a `rejectionReason`
  visible to the business. The post author receives the `post.approved` or
  `post.rejected` notification with a link to the post.
- Only `APPROVED`, non-deleted posts of `ACTIVE`, non-deleted businesses are
  publicly visible.

## API

### Business management (`POSTS_MANAGE`)

- `GET /businesses/mine/:businessId/posts` — list own posts (all statuses) plus
  eligibility flags and the caller's `access` permissions.
- `POST /businesses/mine/:businessId/posts` — create a post.
- `PATCH /businesses/mine/:businessId/posts/:id` — edit a post.
- `DELETE /businesses/mine/:businessId/posts/:id` — soft-delete a post.

### Business comment moderation (`POSTS_MODERATE`)

- `GET /businesses/mine/:businessId/posts/comments` — list comments on the
  business's posts with `status`, `search`, `page` and `pageSize`.
- `PATCH /businesses/mine/:businessId/posts/comments/:commentId` —
  `{ status: "VISIBLE" | "HIDDEN" }`; hiding/showing updates `commentCount`.

### Public feed

- `GET /feed/posts?tab=all|following&businessId=&business=&page=&pageSize=`
  — public feed; `following` requires authentication.
- `GET /businesses/:identifier/posts` — approved posts of one business.
- `GET /posts/:id` — post detail with visible comments.
- `POST /posts/:id/view` — increments `viewCount` (called once when the post
  detail page opens) and returns the new count.
- `GET /me/posts/liked|saved|following` — the signed-in user's liked/saved
  posts and posts from followed businesses (paginated), used by the dashboard
  «فعالیت‌های من» tabs.
- `POST|DELETE /posts/:id/like` — like/unlike.
- `POST|DELETE /posts/:id/bookmark` — bookmark/unbookmark.
- `GET|POST /posts/:id/comments` — list/create comments; `DELETE
  /posts/:id/comments/:commentId` removes own comment.
- `POST /posts/:id/share` — records a share and returns the share URL.
- `POST|DELETE /businesses/:id/follow` — follow/unfollow a business.

### Admin (`ADMIN`)

- `GET /admin/posts` — filter by `status`, `search`, `businessId`.
- `GET /admin/posts/stats` — counts per status plus total and comments.
- `PATCH /admin/posts/:id/review` — `{ action: "approve" | "reject", reason? }`.
- `GET /admin/post-comments` — comment moderation list.
- `PATCH /admin/post-comments/:id` — `{ status: "VISIBLE" | "HIDDEN" }`.
- `GET|PATCH /admin/post-settings` — global module settings.
- `GET /admin/users/:id` — includes counts for authored/reviewed posts,
  comments, likes, shares, bookmarks, follows and delegated-admin invites.

## UI

- `/feed` — Instagram-style RTL feed (desktop 3-column, mobile single-column):
  the post image is rendered edge-to-edge at the top of the card (no border,
  padding or rounding), followed by the text, stats and the four-action bar
  (like/comment/share/bookmark). Multi-image posts use a 2-column grid with
  no gap between tiles. The composer is shown for eligible businesses.
- `/business/[id]/posts` — business post management (create/edit/delete, status
  badges, rejection reasons) gated by `POSTS_MANAGE`. When the caller also has
  `POSTS_MODERATE`, a «نظرات» tab lists comments and lets the business hide or
  restore them.
- `/admin/posts` — admin tabs: pending/all posts, comments moderation and
  settings (including `maxImageSizeKb`, the per-image size limit for posts).
- Business profile (`/businesses/[slug]`) — approved posts render as a
  three-column Instagram-style square grid (6 latest posts per page) with
  like/comment/view overlays and previous/next pagination; each tile links to
  `/posts/[id]`. Post cards in the feed also show the view count.

## Post content rules (links & phones)

- Post text may **not** contain raw links, web addresses, phone numbers,
  emails or `@handles`. The only exception is links and phone numbers that are
  already saved and verified on the same business (`Business.socialLinks`,
  `Business.phone`, `Business.phones`).
- Enforcement is server-side in `validatePostContentLinks`
  (`apps/api/src/modules/posts/posts.helpers.ts`) and runs on both
  `createForBusiness` and `updateForBusiness`. Persian/Arabic digits are
  normalized, URLs are compared after stripping protocol/`www.`/trailing slash,
  and phones are canonicalized (`+98`/`0098`/`0` prefixes) before comparison.
  Digits inside an allowed URL are not treated as a phone number.
- The composer (`post-composer.tsx`) shows an «افزودن از اطلاعات تأییدشدهٔ
  کسب‌وکار» picker with the business's verified social links and phones; it
  appends the exact value into the text. Both `/feed` and
  `/business/[id]/posts` pass the verified contacts to the composer.
- Post image uploads use `uploadWithProgress` (`apps/web/src/lib/api.ts`) and
  display the shared `Progress` component while uploading.

## Image processing

- All user uploads go through `POST /uploads` (`uploads.controller.ts`), which
  converts every image (JPG/PNG/WEBP/GIF) to **WebP** and downscales it to a
  maximum width of 1600px without upscaling, using `sharp` in
  `common/images/image-processing.ts`. This runs server-side without any user
  action; the stored object name ends in `.webp` and is served as `image/webp`.
- Post image uploads pass `?context=post`; the controller then enforces the
  global `BusinessPostSetting.maxImageSizeKb` (default 2048 KB) and rejects
  larger files with a clear message. Other uploads keep the global 5 MB cap.
- AI-generated ad images (`ai.service.ts`) are also converted to WebP before
  being stored.

## SEO & AI

- `/feed` and `/posts/[id]` are server-rendered with metadata, canonical URLs,
  OpenGraph/Twitter cards and JSON-LD (`ItemList`, `SocialMediaPosting`,
  `BreadcrumbList`).
- Approved posts are listed in `/sitemap.xml` (via `GET /seo/sitemap`) and
  summarized in `/llms.txt`.
- Business profiles server-render their latest approved posts so crawlers see
  the content in the initial HTML.
- See `docs/seo-ai.md` for the full SEO/AI strategy.
