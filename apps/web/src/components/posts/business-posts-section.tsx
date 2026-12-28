"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Rss,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  apiRequest,
  type BusinessPostData,
  type FeedPostsResponse,
} from "@/lib/api";
import { postPath } from "@/lib/seo";
import { fa } from "@/lib/utils";

const PAGE_SIZE = 6;

export function BusinessPostsSection({
  businessCode,
  initialPosts,
  initialTotal,
}: {
  businessCode: string;
  initialPosts?: BusinessPostData[];
  initialTotal?: number;
}) {
  const [posts, setPosts] = useState<BusinessPostData[]>(initialPosts ?? []);
  const [total, setTotal] = useState(
    initialTotal ?? initialPosts?.length ?? 0,
  );
  const [page, setPage] = useState(1);
  const [fetching, setFetching] = useState(initialPosts === undefined);
  const [error, setError] = useState("");

  const load = useCallback(
    async (targetPage: number) => {
      setFetching(true);
      setError("");
      try {
        const data = await apiRequest<FeedPostsResponse>(
          `/businesses/${encodeURIComponent(businessCode)}/posts?page=${targetPage}&pageSize=${PAGE_SIZE}`,
        );
        setPosts(data.items);
        setTotal(data.total);
        setPage(data.page);
      } catch (caught) {
        setError((caught as Error).message);
      } finally {
        setFetching(false);
      }
    },
    [businessCode],
  );

  useEffect(() => {
    if (initialPosts !== undefined) {
      return;
    }
    void load(1);
  }, [load, initialPosts]);

  if (!fetching && !error && posts.length === 0) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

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
        <>
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={postPath(post.id)}
                className="group relative block aspect-square overflow-hidden rounded-lg border border-border bg-muted"
              >
                {post.images.length > 0 ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.images[0]}
                    alt="تصویر پست"
                    width={400}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover transition-transform group-hover:scale-105"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center bg-accent/40 p-2 text-center text-[10px] leading-4 text-muted-foreground">
                    <span className="line-clamp-4">{post.content}</span>
                  </span>
                )}
                {post.images.length > 1 ? (
                  <span className="absolute start-1.5 top-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {fa(post.images.length)}
                  </span>
                ) : null}
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-[10px] font-semibold text-white">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="size-3" />
                    {fa(post.likeCount)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="size-3" />
                    {fa(post.commentCount)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="size-3" />
                    {fa(post.viewCount ?? 0)}
                  </span>
                </span>
              </Link>
            ))}
          </div>
          {totalPages > 1 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                صفحه {fa(page)} از {fa(totalPages)}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || fetching}
                  onClick={() => void load(Math.max(1, page - 1))}
                >
                  <ChevronRight className="size-4" />
                  قبلی
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages || fetching}
                  onClick={() => void load(Math.min(totalPages, page + 1))}
                >
                  بعدی
                  <ChevronLeft className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
