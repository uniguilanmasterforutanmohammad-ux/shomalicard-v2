"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Building2,
  Heart,
  Loader2,
  UserPlus,
} from "lucide-react";
import { PostCard } from "@/components/posts/post-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  apiRequest,
  type BusinessCardData,
  type BusinessPostData,
  type FeedPostsResponse,
} from "@/lib/api";
import { cn, fa } from "@/lib/utils";

type ActivityTab =
  | "liked-businesses"
  | "saved-businesses"
  | "following-posts"
  | "liked-posts"
  | "saved-posts";

const tabs: Array<{
  key: ActivityTab;
  label: string;
  kind: "business" | "post";
}> = [
  { key: "liked-businesses", label: "کسب‌وکارهای پسندیده", kind: "business" },
  { key: "saved-businesses", label: "کسب‌وکارهای ذخیره‌شده", kind: "business" },
  { key: "following-posts", label: "پست‌های دنبال‌شده", kind: "post" },
  { key: "liked-posts", label: "پست‌های پسندیده", kind: "post" },
  { key: "saved-posts", label: "پست‌های ذخیره‌شده", kind: "post" },
];

function businessHref(business: BusinessCardData): string {
  return `/businesses/${business.publicCode ?? business.slug}`;
}

export function UserActivity({ currentUserId }: { currentUserId: string }) {
  const [tab, setTab] = useState<ActivityTab>("liked-businesses");
  const [businesses, setBusinesses] = useState<BusinessCardData[]>([]);
  const [posts, setPosts] = useState<BusinessPostData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (next: ActivityTab) => {
    setLoading(true);
    setError("");
    setBusinesses([]);
    setPosts([]);
    try {
      if (next === "liked-businesses" || next === "saved-businesses") {
        const endpoint =
          next === "liked-businesses"
            ? "/businesses/mine/liked"
            : "/businesses/mine/saved";
        setBusinesses(await apiRequest<BusinessCardData[]>(endpoint));
      } else {
        const endpoint =
          next === "following-posts"
            ? "/me/posts/following"
            : next === "liked-posts"
              ? "/me/posts/liked"
              : "/me/posts/saved";
        const data = await apiRequest<FeedPostsResponse>(
          `${endpoint}?pageSize=12`,
        );
        setPosts(data.items);
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(tab);
  }, [tab, load]);

  const activeTab = tabs.find((item) => item.key === tab)!;

  return (
    <Card>
      <CardHeader>
        <CardTitle>فعالیت‌های من</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex flex-wrap gap-1.5 pb-1">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                tab === item.key
                  ? "border-brand bg-brand text-brand-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {item.key === "liked-businesses" ||
              item.key === "liked-posts" ? (
                <Heart className="size-3.5" />
              ) : item.key === "saved-businesses" ||
                item.key === "saved-posts" ? (
                <Bookmark className="size-3.5" />
              ) : item.key === "following-posts" ? (
                <UserPlus className="size-3.5" />
              ) : (
                <Building2 className="size-3.5" />
              )}
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-10 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : error ? (
          <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : activeTab.kind === "business" ? (
          businesses.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              موردی ثبت نشده است.
            </p>
          ) : (
            <div className="grid gap-3">
              {businesses.map((business) => (
                <Link
                  key={business.id}
                  href={businessHref(business)}
                  className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:border-brand/50"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground">
                    {business.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={business.logoUrl}
                        alt={business.name}
                        width={44}
                        height={44}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover"
                      />
                    ) : (
                      <Building2 className="size-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {business.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {business.category?.name ?? "کسب‌وکار"}
                      {business.city ? ` · ${business.city.name}` : ""}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )
        ) : posts.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            موردی ثبت نشده است.
          </p>
        ) : (
          <div className="grid gap-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={currentUserId}
                onUpdate={(patch) =>
                  setPosts((current) =>
                    current.map((item) =>
                      item.id === post.id ? { ...item, ...patch } : item,
                    ),
                  )
                }
              />
            ))}
          </div>
        )}

        {!loading && !error && activeTab.kind === "post" && posts.length > 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {fa(posts.length)} پست
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
