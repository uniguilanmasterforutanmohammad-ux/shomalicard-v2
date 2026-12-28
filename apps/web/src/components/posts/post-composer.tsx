"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Phone, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SocialIcon } from "@/components/ui/social-icon";
import {
  apiRequest,
  uploadWithProgress,
  type BusinessPostData,
} from "@/lib/api";
import type { SocialLinkItem } from "@/lib/social";
import { fa } from "@/lib/utils";

export function PostComposer({
  businessId,
  businessName,
  maxImages,
  maxContentLength,
  allowImages,
  autoApprove,
  verifiedLinks = [],
  verifiedPhones = [],
  onCreated,
}: {
  businessId: string;
  businessName?: string;
  maxImages: number;
  maxContentLength: number;
  allowImages: boolean;
  autoApprove?: boolean;
  verifiedLinks?: SocialLinkItem[];
  verifiedPhones?: string[];
  onCreated: (post: BusinessPostData) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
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
    setUploadProgress(0);
    try {
      const uploaded: string[] = [];
      for (let index = 0; index < selected.length; index += 1) {
        const file = selected[index];
        const body = new FormData();
        body.append("file", file);
        const result = await uploadWithProgress<{ url: string }>(
          "/uploads?context=post",
          body,
          (percent) => {
            setUploadProgress(
              Math.round(((index + percent / 100) / selected.length) * 100),
            );
          },
        );
        uploaded.push(result.url);
      }
      setImages((current) => [...current, ...uploaded]);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setUploading(false);
      setUploadProgress(null);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  function appendValue(value: string) {
    setContent((current) => {
      const next = current ? `${current}\n${value}` : value;
      return next.slice(0, maxContentLength);
    });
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

      {verifiedLinks.length > 0 || verifiedPhones.length > 0 ? (
        <div className="mt-3 rounded-xl border border-border bg-muted/40 p-3">
          <p className="text-xs font-medium">
            افزودن از اطلاعات تأییدشدهٔ کسب‌وکار
          </p>
          <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
            درج لینک یا شمارهٔ تماس در متن پست فقط از موارد تأییدشدهٔ همین
            کسب‌وکار مجاز است.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {verifiedLinks.map((link) => (
              <button
                key={link.key}
                type="button"
                onClick={() => appendValue(link.url)}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs transition-colors hover:bg-accent disabled:opacity-50"
              >
                <SocialIcon
                  name={link.key}
                  className="size-5"
                  iconClassName="size-3"
                />
                {link.label}
              </button>
            ))}
            {verifiedPhones.map((phone) => (
              <button
                key={phone}
                type="button"
                onClick={() => appendValue(phone)}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs transition-colors hover:bg-accent disabled:opacity-50"
              >
                <Phone className="size-3.5" strokeWidth={1.75} />
                <span dir="ltr">{phone}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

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

      {uploadProgress !== null ? (
        <Progress
          value={uploadProgress}
          label="در حال آپلود تصویر…"
          showValue
          size="sm"
          className="mt-3"
        />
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
