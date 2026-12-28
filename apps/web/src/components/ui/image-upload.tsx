"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { uploadWithProgress } from "@/lib/api";
import { cn } from "@/lib/utils";

export function ImageUpload({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value?: string | null;
  onChange: (url: string | null) => void;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function handleFile(file: File | undefined) {
    if (!file) {
      return;
    }
    setError("");
    setUploading(true);
    setProgress(0);
    try {
      const body = new FormData();
      body.append("file", file);
      const result = await uploadWithProgress<{ url: string }>(
        "/uploads",
        body,
        setProgress,
      );
      onChange(result.url);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setUploading(false);
      setProgress(null);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <div className={className}>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="relative overflow-hidden rounded-xl border border-dashed border-border bg-muted/30">
        {value ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt={label}
              width={800}
              height={320}
              className="h-40 w-full object-cover"
            />
            <button
              type="button"
              onClick={() => onChange(null)}
              className="absolute top-2 left-2 inline-flex size-8 items-center justify-center rounded-lg bg-background/90 text-destructive shadow"
              aria-label="حذف تصویر"
            >
              <X className="size-4" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className={cn(
              "flex h-40 w-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground",
              uploading && "opacity-60",
            )}
          >
            {uploading ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <ImagePlus className="size-6" strokeWidth={1.6} />
            )}
            {uploading ? "در حال آپلود..." : "انتخاب تصویر (حداکثر ۵ مگابایت)"}
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </div>
      {progress !== null ? (
        <Progress
          value={progress}
          label="در حال آپلود…"
          showValue
          size="sm"
          className="mt-2"
        />
      ) : null}
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
