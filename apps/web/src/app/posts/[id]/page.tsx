"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PostCard } from "@/components/posts/post-card";
import { apiRequest, type BusinessPostData } from "@/lib/api";
import { useSession } from "@/lib/use-session";

export default function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading } = useSession();
  const [post, setPost] = useState<BusinessPostData | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) {
      return;
    }
    let cancelled = false;
    setFetching(true);
    apiRequest<BusinessPostData>(`/posts/${id}`)
      .then((data) => {
        if (!cancelled) {
          setPost(data);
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
  }, [id, loading, user]);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Container className="max-w-2xl py-6">
          <Link
            href="/feed"
            className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="size-4" />
            بازگشت به فید
          </Link>
          {fetching ? (
            <div className="flex justify-center py-16 text-muted-foreground">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : error || !post ? (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error || "پست یافت نشد"}
            </p>
          ) : (
            <PostCard
              post={post}
              currentUserId={user?.id ?? null}
              initialCommentsOpen
              onUpdate={(patch) =>
                setPost((current) =>
                  current ? { ...current, ...patch } : current,
                )
              }
            />
          )}
        </Container>
      </main>
      <SiteFooter />
    </div>
  );
}
