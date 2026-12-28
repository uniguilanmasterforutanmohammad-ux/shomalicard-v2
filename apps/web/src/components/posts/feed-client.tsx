"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Loader2,
  Rss,
  Sparkles,
  Users,
} from "lucide-react";
import { Container } from "@/components/layout/container";
import { PostCard } from "@/components/posts/post-card";
import { PostComposer } from "@/components/posts/post-composer";
import { Button } from "@/components/ui/button";
import {
  apiRequest,
  type BusinessCardData,
  type BusinessDetailData,
  type BusinessPostData,
  type BusinessPostsManageResponse,
  type FeedPostsResponse,
} from "@/lib/api";
import { hasBusinessAccess } from "@/lib/business-permissions";
import { socialLinkList, type SocialLinkItem } from "@/lib/social";
import { useSession } from "@/lib/use-session";
import { fa } from "@/lib/utils";

type FeedTab = "all" | "following";

interface ComposerBusiness {
  id: string;
  name: string;
  maxImages: number;
  maxContentLength: number;
  allowImages: boolean;
  autoApprove: boolean;
  verifiedLinks: SocialLinkItem[];
  verifiedPhones: string[];
}

export function FeedClient({
  initialPosts,
  initialTotal,
  initialSuggested,
}: {
  initialPosts: BusinessPostData[];
  initialTotal: number;
  initialSuggested: BusinessCardData[];
}) {
  const { user, loading } = useSession();
  const [tab, setTab] = useState<FeedTab>("all");
  const [posts, setPosts] = useState<BusinessPostData[]>(initialPosts);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [fetching, setFetching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [composerBusiness, setComposerBusiness] =
    useState<ComposerBusiness | null>(null);
  const [suggested] = useState<BusinessCardData[]>(initialSuggested);
  const skipInitialFetch = useRef(true);

  const loadFeed = useCallback(
    async (targetTab: FeedTab, targetPage: number, append: boolean) => {
      if (targetTab === "following" && !user) {
        setPosts([]);
        setTotal(0);
        setFetching(false);
        return;
      }
      if (append) {
        setLoadingMore(true);
      } else {
        setFetching(true);
      }
      setError("");
      try {
        const data = await apiRequest<FeedPostsResponse>(
          `/feed/posts?tab=${targetTab}&page=${targetPage}&pageSize=10`,
        );
        setPosts((current) =>
          append ? [...current, ...data.items] : data.items,
        );
        setTotal(data.total);
        setPage(data.page);
      } catch (caught) {
        setError((caught as Error).message);
      } finally {
        setFetching(false);
        setLoadingMore(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (loading) {
      return;
    }
    if (skipInitialFetch.current && tab === "all") {
      skipInitialFetch.current = false;
      return;
    }
    void loadFeed(tab, 1, false);
  }, [tab, loading, loadFeed]);

  useEffect(() => {
    if (loading || !user) {
      setComposerBusiness(null);
      return;
    }
    let cancelled = false;
    apiRequest<BusinessCardData[]>("/businesses/mine")
      .then(async (businesses) => {
        const manageable = businesses.filter((business) =>
          hasBusinessAccess(business.access, "POSTS_MANAGE"),
        );
        for (const business of manageable) {
          try {
            const managed = await apiRequest<BusinessPostsManageResponse>(
              `/businesses/mine/${business.id}/posts?pageSize=1`,
            );
            if (managed.postingEnabled) {
              let verifiedLinks: SocialLinkItem[] = [];
              let verifiedPhones: string[] = [];
              try {
                const detail = await apiRequest<BusinessDetailData>(
                  `/businesses/${business.publicCode ?? business.slug}?view=business`,
                );
                verifiedLinks = socialLinkList(detail.socialLinks);
                const phoneSet = new Set<string>();
                if (detail.phone) phoneSet.add(detail.phone);
                for (const phone of detail.phones ?? []) {
                  if (phone) phoneSet.add(phone);
                }
                verifiedPhones = Array.from(phoneSet);
              } catch {
                // Verified contacts are optional; the composer still works.
              }
              if (!cancelled) {
                setComposerBusiness({
                  id: business.id,
                  name: business.name,
                  maxImages: managed.maxImages,
                  maxContentLength: managed.maxContentLength,
                  allowImages: managed.allowImages,
                  autoApprove: managed.autoApprove,
                  verifiedLinks,
                  verifiedPhones,
                });
              }
              return;
            }
          } catch {
            // Skip businesses the user cannot manage.
          }
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  function updatePost(postId: string, patch: Partial<BusinessPostData>) {
    setPosts((current) =>
      current.map((item) =>
        item.id === postId ? { ...item, ...patch } : item,
      ),
    );
  }

  const hasMore = posts.length < total;

  return (
    <Container className="py-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="flex items-center gap-2 text-lg font-bold">
              <Rss className="size-5 text-brand" />
              فید کسب‌وکارها
            </h1>
            <div className="flex rounded-xl border border-border bg-card p-1">
              <button
                type="button"
                onClick={() => setTab("all")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === "all"
                    ? "bg-brand text-brand-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                همه
              </button>
              <button
                type="button"
                onClick={() => setTab("following")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === "following"
                    ? "bg-brand text-brand-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                دنبال‌شده‌ها
              </button>
            </div>
          </div>

          {composerBusiness ? (
            <PostComposer
              businessId={composerBusiness.id}
              businessName={composerBusiness.name}
              maxImages={composerBusiness.maxImages}
              maxContentLength={composerBusiness.maxContentLength}
              allowImages={composerBusiness.allowImages}
              autoApprove={composerBusiness.autoApprove}
              verifiedLinks={composerBusiness.verifiedLinks}
              verifiedPhones={composerBusiness.verifiedPhones}
              onCreated={(created) => {
                if (created.status === "APPROVED") {
                  setPosts((current) => [created, ...current]);
                  setTotal((current) => current + 1);
                }
              }}
            />
          ) : null}

          {error ? (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {fetching ? (
            <div className="flex justify-center py-16 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : tab === "following" && !user ? (
            <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
              <Users className="mx-auto mb-3 size-9 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                برای مشاهده پست‌های کسب‌وکارهای دنبال‌شده وارد حساب شوید.
              </p>
              <Link href="/login" className="mt-4 inline-block">
                <Button size="sm">ورود به حساب</Button>
              </Link>
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
              <Sparkles className="mx-auto mb-3 size-9 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {tab === "following"
                  ? "هنوز کسب‌وکاری را دنبال نکرده‌اید."
                  : "هنوز پستی منتشر نشده است."}
              </p>
              {tab === "following" ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-4"
                  onClick={() => setTab("all")}
                >
                  مشاهده همه پست‌ها
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={user?.id ?? null}
                  onUpdate={(patch) => updatePost(post.id, patch)}
                />
              ))}
              {hasMore ? (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="outline"
                    loading={loadingMore}
                    onClick={() => void loadFeed(tab, page + 1, true)}
                  >
                    نمایش پست‌های بیشتر
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        <aside className="hidden space-y-4 lg:block">
          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold">
              کسب‌وکارهای پیشنهادی
            </h2>
            {suggested.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                موردی برای نمایش نیست.
              </p>
            ) : (
              <ul className="space-y-3">
                {suggested.map((business) => (
                  <li key={business.id}>
                    <Link
                      href={`/businesses/${business.publicCode ?? business.slug}`}
                      className="flex items-center gap-2.5 rounded-xl p-1 transition-colors hover:bg-muted"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-accent text-accent-foreground">
                        {business.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={business.logoUrl}
                            alt={business.name}
                            width={36}
                            height={36}
                            loading="lazy"
                            decoding="async"
                            className="size-full object-cover"
                          />
                        ) : (
                          <Building2 className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {business.name}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {business.category?.name ?? "کسب‌وکار"}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/businesses"
              className="mt-3 block text-center text-xs font-medium text-brand hover:underline"
            >
              مشاهده همه کسب‌وکارها
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="size-4 text-brand" />
              پست کسب‌وکار
            </h2>
            <p className="text-xs leading-6 text-muted-foreground">
              کسب‌وکارها می‌توانند خدمات و اخبار خود را منتشر کنند و کاربران
              آن‌ها را دنبال، پسند و با دیگران به اشتراک بگذارند.
            </p>
            {user ? (
              <Link
                href="/business"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"
              >
                مدیریت پست‌ها
              </Link>
            ) : (
              <Link
                href="/register"
                className="mt-3 inline-block text-xs font-medium text-brand hover:underline"
              >
                ساخت کسب‌وکار
              </Link>
            )}
          </div>

          <p className="px-2 text-center text-[11px] text-muted-foreground">
            {fa(total)} پست منتشرشده
          </p>
        </aside>
      </div>
    </Container>
  );
}
