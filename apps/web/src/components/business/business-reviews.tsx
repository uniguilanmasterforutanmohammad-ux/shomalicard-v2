"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MessageSquare, Star, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { StarRating } from "@/components/ui/star-rating";
import {
  apiRequest,
  ApiError,
  type BusinessReviewsData,
  type ReviewData,
} from "@/lib/api";
import { useSession } from "@/lib/use-session";
import { cn, fa } from "@/lib/utils";

function formatReviewDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(
      new Date(value),
    );
  } catch {
    return value;
  }
}

export function BusinessReviews({ businessCode }: { businessCode: string }) {
  const { user, loading: sessionLoading } = useSession();
  const [data, setData] = useState<BusinessReviewsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await apiRequest<BusinessReviewsData>(
        `/businesses/${businessCode}/reviews`,
      );
      setData(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "بارگذاری نظرات ناموفق بود");
    } finally {
      setLoading(false);
    }
  }, [businessCode]);

  useEffect(() => {
    void load();
  }, [load]);

  const myReview =
    user && data
      ? data.items.find((item) => item.user.id === user.id) ?? null
      : null;

  useEffect(() => {
    if (myReview) {
      setRating(myReview.rating);
      setComment(myReview.comment ?? "");
    }
  }, [myReview]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest<ReviewData>(`/businesses/${businessCode}/reviews`, {
        method: "POST",
        body: JSON.stringify({
          rating,
          comment: comment.trim() || undefined,
        }),
      });
      setSuccess("نظر شما ثبت شد.");
      await load();
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "ثبت نظر ناموفق بود",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/businesses/${businessCode}/reviews/mine`, {
        method: "DELETE",
      });
      setRating(5);
      setComment("");
      setSuccess("نظر شما حذف شد.");
      await load();
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "حذف نظر ناموفق بود",
      );
    } finally {
      setDeleting(false);
    }
  }

  const average = data?.average ?? 0;
  const count = data?.count ?? 0;

  return (
    <section
      aria-label="نظرات و امتیازدهی"
      className="mt-6 rounded-2xl border border-border bg-card p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <MessageSquare className="size-5 text-brand" strokeWidth={1.75} />
          نظرات و امتیازدهی
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold">{fa(average.toFixed(1))}</span>
          <div className="text-xs text-muted-foreground">
            <StarRating value={average} size="md" />
            <span className="mt-0.5 block">{fa(count)} نظر</span>
          </div>
        </div>
      </div>

      {user ? (
        <form
          onSubmit={handleSubmit}
          className="mt-5 rounded-xl border border-border bg-background p-4"
        >
          <p className="text-sm font-medium">
            {myReview ? "ویرایش نظر شما" : "امتیاز و نظر خود را ثبت کنید"}
          </p>
          <div className="mt-3 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`${fa(value)} ستاره`}
                aria-pressed={rating >= value}
                onClick={() => setRating(value)}
                className="rounded-md p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Star
                  className={cn(
                    "size-6",
                    rating >= value
                      ? "fill-amber-400 text-amber-400"
                      : "text-muted-foreground/40",
                  )}
                  strokeWidth={1.5}
                />
              </button>
            ))}
            <span className="ms-2 text-sm text-muted-foreground">
              {fa(rating)} از ۵
            </span>
          </div>
          <Textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="تجربه خود از این کسب‌وکار را بنویسید (اختیاری)"
            maxLength={1000}
            className="mt-3"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              {myReview ? "ذخیره تغییرات" : "ثبت نظر"}
            </Button>
            {myReview ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                حذف نظر من
              </Button>
            ) : null}
          </div>
        </form>
      ) : sessionLoading ? (
        <div className="mt-5 h-20 animate-pulse rounded-xl bg-muted" />
      ) : (
        <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
          برای ثبت امتیاز و نظر{" "}
          <Link href="/login" className="font-medium text-brand hover:underline">
            وارد حساب کاربری
          </Link>{" "}
          شوید.
        </p>
      )}

      {error ? (
        <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="mt-3 rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
          {success}
        </p>
      ) : null}

      <div className="mt-5 space-y-3">
        {loading ? (
          <div className="space-y-2">
            <div className="h-16 animate-pulse rounded-xl bg-muted" />
            <div className="h-16 animate-pulse rounded-xl bg-muted" />
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            هنوز نظری ثبت نشده است. اولین نفر باشید!
          </p>
        ) : (
          data?.items.map((review) => (
            <article
              key={review.id}
              className="rounded-xl border border-border bg-background p-4"
            >
              <div className="flex items-start gap-3">
                <Avatar name={review.user.fullName} className="size-9" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium">
                      {review.user.fullName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatReviewDate(review.createdAt)}
                    </span>
                  </div>
                  <StarRating value={review.rating} className="mt-1" />
                  {review.comment ? (
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {review.comment}
                    </p>
                  ) : null}
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
