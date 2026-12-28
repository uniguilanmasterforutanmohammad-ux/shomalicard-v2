"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { apiRequest, type BusinessPostData } from "@/lib/api";
import { fa } from "@/lib/utils";

export function PostComposer({
  businessId,
  businessName,
  maxImages,
  maxContentLength,
  allowImages,
  autoApprove,
  onCreated,
}: {
  businessId: string;
  businessName?: string;
  maxImages: number;
  maxContentLength: number;
  allowImages: boolean;
  autoApprove?: boolean;
  onCreated: (post: BusinessPostData) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }
    setError("");
    const remaining = maxImages - images.length;
    const selected = Array.from(files).slice(0, remaining);
    if (selected.length === 0) {
      setError(`حداکثر ${fa(maxImages)} تصویر مجاز است`);
      return;
    }
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of selected) {
        const body = new FormData();
        body.append("file", file);
        const result = await apiRequest<{ url: string }>("/uploads?context=post", {
          method: "POST",
          body,
        });
        uploaded.push(result.url);
      }
      setImages((current) => [...current, ...uploaded]);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      setError("متن پست نمی‌تواند خالی باشد");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const created = await apiRequest<BusinessPostData>(
        `/businesses/mine/${businessId}/posts`,
        {
          method: "POST",
          body: JSON.stringify({ content: trimmed, images }),
        },
      );
      setContent("");
      setImages([]);
      onCreated(created);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-border bg-card p-4"
    >
      <p className="mb-2 text-sm font-semibold">
        {businessName ? `پست جدید از طرف ${businessName}` : "پست جدید"}
      </p>
      <Textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="خدمات، اخبار یا پیشنهادهای کسب‌وکار خود را با کاربران به اشتراک بگذارید…"
        maxLength={maxContentLength}
        disabled={submitting}
      />
      <div className="mt-1 text-left text-xs text-muted-foreground">
        {fa(content.length)} / {fa(maxContentLength)}
      </div>

      {images.length > 0 ? (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((image) => (
            <div
              key={image}
              className="relative overflow-hidden rounded-xl border border-border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image}
                alt="تصویر پست"
                width={400}
                height={96}
                className="h-24 w-full object-cover"
              />
              <button
                type="button"
                onClick={() =>
                  setImages((current) =>
                    current.filter((item) => item !== image),
                  )
                }
                aria-label="حذف تصویر"
                className="absolute top-1 left-1 inline-flex size-6 items-center justify-center rounded-md bg-background/90 text-destructive shadow"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {allowImages ? (
            <>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(event) => void handleFiles(event.target.files)}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                  uploading || submitting || images.length >= maxImages
                }
                onClick={() => inputRef.current?.click()}
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ImagePlus className="size-4" />
                )}
                افزودن تصویر
              </Button>
            </>
          ) : null}
          {autoApprove === false ? (
            <span className="text-xs text-muted-foreground">
              پست پس از تأیید ادمین منتشر می‌شود.
            </span>
          ) : null}
        </div>
        <Button
          type="submit"
          size="sm"
          loading={submitting}
          disabled={uploading || content.trim().length === 0}
        >
          <Send className="size-4" />
          انتشار پست
        </Button>
      </div>
    </form>
  );
}
