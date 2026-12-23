"use client";

import { useEffect, useState } from "react";
import { Loader2, Rss } from "lucide-react";
import { PostCard } from "@/components/posts/post-card";
import {
  apiRequest,
  type BusinessPostData,
  type FeedPostsResponse,
} from "@/lib/api";
import { useSession } from "@/lib/use-session";

export function BusinessPostsSection({
  businessCode,
  initialPosts,
}: {
  businessCode: string;
  initialPosts?: BusinessPostData[];
}) {
  const { user } = useSession();
  const [posts, setPosts] = useState<BusinessPostData[]>(initialPosts ?? []);
  const [fetching, setFetching] = useState(initialPosts === undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialPosts !== undefined) {
      return;
    }
    let cancelled = false;
    setFetching(true);
    apiRequest<FeedPostsResponse>(
      `/businesses/${encodeURIComponent(businessCode)}/posts?page=1&pageSize=10`,
    )
      .then((data) => {
        if (!cancelled) {
          setPosts(data.items);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFetching(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [businessCode, user?.id, initialPosts]);

  if (!fetching && !error && posts.length === 0) {
    return null;
  }

  return (
    <section className="mt-8">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
        <Rss className="size-5 text-brand" />
        پست‌های کسب‌وکار
      </h2>
      {fetching ? (
        <div className="flex justify-center py-10 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={user?.id ?? null}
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
    </section>
  );
}
