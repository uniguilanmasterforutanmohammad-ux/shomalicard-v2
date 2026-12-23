"use client";

import { useState } from "react";
import { PostCard } from "@/components/posts/post-card";
import type { BusinessPostData } from "@/lib/api";
import { useSession } from "@/lib/use-session";

export function PostDetailClient({
  initialPost,
}: {
  initialPost: BusinessPostData;
}) {
  const { user } = useSession();
  const [post, setPost] = useState(initialPost);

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
