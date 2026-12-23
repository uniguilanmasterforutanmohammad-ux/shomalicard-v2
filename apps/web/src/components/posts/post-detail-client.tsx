"use client";

import { useEffect, useState } from "react";
import { PostCard } from "@/components/posts/post-card";
import { apiRequest, type BusinessPostData } from "@/lib/api";
import { useSession } from "@/lib/use-session";

export function PostDetailClient({
  initialPost,
}: {
  initialPost: BusinessPostData;
}) {
  const { user } = useSession();
  const [post, setPost] = useState(initialPost);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ viewCount: number }>(
      `/posts/${encodeURIComponent(initialPost.id)}/view`,
      { method: "POST" },
    )
      .then((result) => {
        if (!cancelled) {
          setPost((current) => ({
            ...current,
            viewCount: result.viewCount,
          }));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [initialPost.id]);

  return (
    <PostCard
      post={post}
      currentUserId={user?.id ?? null}
      initialCommentsOpen
      onUpdate={(patch) =>
        setPost((current) => ({ ...current, ...patch }))
      }
    />
  );
}
