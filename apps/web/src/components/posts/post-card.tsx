"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Bookmark,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Send,
  Share2,
  Trash2,
  UserPlus,
  UserCheck,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  apiRequest,
  type BusinessPostCommentData,
  type BusinessPostData,
} from "@/lib/api";
import { fa } from "@/lib/utils";

function formatPostDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(value));
  } catch {
    return "";
  }
}

export function PostCard({
  post,
  currentUserId,
  onUpdate,
  initialCommentsOpen = false,
  hideFollow = false,
}: {
  post: BusinessPostData;
  currentUserId?: string | null;
  onUpdate?: (patch: Partial<BusinessPostData>) => void;
  initialCommentsOpen?: boolean;
  hideFollow?: boolean;
}) {
  const [commentsOpen, setCommentsOpen] = useState(initialCommentsOpen);
  const [comments, setComments] = useState<BusinessPostCommentData[] | null>(
    null,
  );
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const businessCode = post.business.publicCode ?? post.business.slug;

  async function toggleLike() {
    if (!currentUserId) {
      setError("برای پسندیدن پست وارد حساب شوید");
      return;
    }
    setBusy("like");
    setError("");
    try {
      const result = await apiRequest<{ liked: boolean; likeCount: number }>(
        `/posts/${post.id}/like`,
        { method: post.isLiked ? "DELETE" : "POST" },
      );
      onUpdate?.({
        isLiked: result.liked,
        likeCount: result.likeCount,
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleBookmark() {
    if (!currentUserId) {
      setError("برای ذخیره پست وارد حساب شوید");
      return;
    }
    setBusy("bookmark");
    setError("");
    try {
      const result = await apiRequest<{ bookmarked: boolean }>(
        `/posts/${post.id}/bookmark`,
        { method: post.isBookmarked ? "DELETE" : "POST" },
      );
      onUpdate?.({ isBookmarked: result.bookmarked });
      setNotice(result.bookmarked ? "پست ذخیره شد" : "پست از ذخیره‌ها حذف شد");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleFollow() {
    if (!currentUserId) {
      setError("برای دنبال کردن کسب‌وکار وارد حساب شوید");
      return;
    }
    setBusy("follow");
    setError("");
    try {
      const result = await apiRequest<{
        following: boolean;
        followerCount: number;
      }>(`/businesses/${post.businessId}/follow`, {
        method: post.isFollowingBusiness ? "DELETE" : "POST",
      });
      onUpdate?.({
        isFollowingBusiness: result.following,
        business: {
          ...post.business,
          followerCount: result.followerCount,
        },
      });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleComments() {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next && comments === null) {
      setLoadingComments(true);
      setError("");
      try {
        const list = await apiRequest<BusinessPostCommentData[]>(
          `/posts/${post.id}/comments`,
        );
        setComments(list);
      } catch (caught) {
        setError((caught as Error).message);
      } finally {
        setLoadingComments(false);
      }
    }
  }

  async function submitComment(event: React.FormEvent) {
    event.preventDefault();
    if (!currentUserId) {
      setError("برای ثبت نظر وارد حساب شوید");
      return;
    }
    const body = commentBody.trim();
    if (!body) {
      return;
    }
    setBusy("comment");
    setError("");
    try {
      const created = await apiRequest<BusinessPostCommentData>(
        `/posts/${post.id}/comments`,
        { method: "POST", body: JSON.stringify({ body }) },
      );
      setComments((current) => [...(current ?? []), created]);
      setCommentBody("");
      onUpdate?.({ commentCount: post.commentCount + 1 });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function removeComment(commentId: string) {
    setBusy(`comment-${commentId}`);
    setError("");
    try {
      await apiRequest(`/posts/${post.id}/comments/${commentId}`, {
        method: "DELETE",
      });
      setComments((current) =>
        (current ?? []).filter((item) => item.id !== commentId),
      );
      onUpdate?.({ commentCount: Math.max(0, post.commentCount - 1) });
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setError("");
    setNotice("");
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/posts/${post.id}`
        : `/posts/${post.id}`;
    setBusy("share");
    try {
      const result = await apiRequest<{ shareCount: number }>(
        `/posts/${post.id}/share`,
        { method: "POST", body: JSON.stringify({ channel: "link" }) },
      );
      onUpdate?.({ shareCount: result.shareCount });
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: post.business.name,
          text: post.content.slice(0, 120),
          url,
        });
      } else if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setNotice("لینک پست کپی شد");
      }
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="flex min-w-0 items-start gap-3">
          <Link
            href={`/businesses/${businessCode}`}
            className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground"
          >
            {post.business.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.business.logoUrl}
                alt={post.business.name}
                width={44}
                height={44}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            ) : (
              <Avatar
                name={post.business.name}
                className="size-11 rounded-xl"
              />
            )}
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/businesses/${businessCode}`}
                className="truncate font-semibold hover:underline"
              >
                {post.business.name}
              </Link>
              {post.business.isVerified ? (
                <BadgeCheck
                  className="size-4 shrink-0 text-brand"
                  aria-label="کسب‌وکار تأییدشده"
                />
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {fa(post.business.followerCount)} دنبال‌کننده ·{" "}
              {formatPostDate(post.publishedAt ?? post.createdAt)}
            </p>
          </div>
        </div>
        {!hideFollow ? (
          <Button
            size="sm"
            variant={post.isFollowingBusiness ? "secondary" : "outline"}
            loading={busy === "follow"}
            onClick={() => void toggleFollow()}
          >
            {post.isFollowingBusiness ? (
              <UserCheck className="size-4" />
            ) : (
              <UserPlus className="size-4" />
            )}
            {post.isFollowingBusiness ? "دنبال می‌کنید" : "دنبال کردن"}
          </Button>
        ) : null}
      </div>

      {post.images.length > 0 ? (
        <div
          className={
            post.images.length === 1 ? "" : "grid grid-cols-2 gap-0.5"
          }
        >
          {post.images.map((image) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={image}
              src={image}
              alt="تصویر پست"
              width={800}
              height={600}
              loading="lazy"
              decoding="async"
              className={
                post.images.length === 1
                  ? "max-h-[32rem] w-full object-cover"
                  : "aspect-square w-full object-cover"
              }
            />
          ))}
        </div>
      ) : null}

      <div className="px-4 py-3">
        <p className="whitespace-pre-line text-sm leading-7 text-foreground">
          {post.content}
        </p>
      </div>

      <div className="flex items-center justify-between gap-1 border-t border-border px-2 py-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 px-2">
          <span className="inline-flex items-center gap-1">
            <Eye className="size-3.5" />
            {fa(post.viewCount ?? 0)} بازدید
          </span>
          {post.likeCount > 0 ? (
            <span>{fa(post.likeCount)} پسند</span>
          ) : null}
          {post.commentCount > 0 ? (
            <span>{fa(post.commentCount)} نظر</span>
          ) : null}
          {post.shareCount > 0 ? (
            <span>{fa(post.shareCount)} اشتراک</span>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-4 border-t border-border">
        <button
          type="button"
          onClick={() => void toggleLike()}
          disabled={busy === "like"}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors hover:bg-muted ${
            post.isLiked ? "text-danger" : "text-muted-foreground"
          }`}
        >
          {busy === "like" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Heart
              className={`size-4 ${post.isLiked ? "fill-current" : ""}`}
            />
          )}
          پسندیدن
        </button>
        <button
          type="button"
          onClick={() => void toggleComments()}
          className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted"
        >
          <MessageCircle className="size-4" />
          نظر
        </button>
        <button
          type="button"
          onClick={() => void share()}
          disabled={busy === "share"}
          className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted"
        >
          {busy === "share" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Share2 className="size-4" />
          )}
          اشتراک
        </button>
        <button
          type="button"
          onClick={() => void toggleBookmark()}
          disabled={busy === "bookmark"}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors hover:bg-muted ${
            post.isBookmarked ? "text-brand" : "text-muted-foreground"
          }`}
        >
          <Bookmark
            className={`size-4 ${post.isBookmarked ? "fill-current" : ""}`}
          />
          ذخیره
        </button>
      </div>

      {error ? (
        <p className="mx-4 mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mx-4 mb-3 rounded-lg bg-success/15 px-3 py-2 text-xs text-success">
          {notice}
        </p>
      ) : null}

      {commentsOpen ? (
        <div className="space-y-3 border-t border-border p-4">
          {loadingComments ? (
            <div className="flex justify-center py-4 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : comments && comments.length > 0 ? (
            <div className="space-y-3">
              {comments.map((comment) => (
                <div key={comment.id} className="flex items-start gap-2.5">
                  <Avatar
                    name={comment.user.fullName}
                    className="size-8 text-xs"
                  />
                  <div className="min-w-0 flex-1 rounded-xl bg-muted px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">
                        {comment.user.fullName}
                      </span>
                      {comment.user.id === currentUserId ? (
                        <button
                          type="button"
                          onClick={() => void removeComment(comment.id)}
                          disabled={busy === `comment-${comment.id}`}
                          aria-label="حذف نظر"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-xs leading-6">
                      {comment.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              هنوز نظری ثبت نشده است. اولین نفر باشید!
            </p>
          )}

          <form onSubmit={submitComment} className="flex items-center gap-2">
            <Input
              value={commentBody}
              onChange={(event) => setCommentBody(event.target.value)}
              placeholder="نظر خود را بنویسید…"
              maxLength={1000}
              disabled={!currentUserId || busy === "comment"}
            />
            <Button
              type="submit"
              size="sm"
              loading={busy === "comment"}
              disabled={!currentUserId || commentBody.trim().length === 0}
            >
              <Send className="size-4" />
              ارسال
            </Button>
          </form>
          {!currentUserId ? (
            <p className="text-xs text-muted-foreground">
              برای ثبت نظر ابتدا{" "}
              <Link href="/login" className="text-brand hover:underline">
                وارد حساب
              </Link>{" "}
              شوید.
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
