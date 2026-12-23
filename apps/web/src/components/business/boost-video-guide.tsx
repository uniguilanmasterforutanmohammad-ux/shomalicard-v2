"use client";

import { useState } from "react";
import { Play, Video } from "lucide-react";
import { getBoostGuide } from "@/lib/boost-guides";
import { fa } from "@/lib/utils";

export function BoostVideoGuide({ slug }: { slug: string }) {
  const guide = getBoostGuide(slug);
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState(false);

  if (!guide) {
    return null;
  }

  const hasVideo = Boolean(guide.videoUrl);

  return (
    <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Video className="size-3.5 text-brand" strokeWidth={1.75} />
          راهنمای ویدیویی
        </span>
        <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand">
          {guide.durationLabel}
        </span>
      </div>

      <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-card">
        {playing && guide.videoUrl ? (
          <video
            src={guide.videoUrl}
            controls
            autoPlay
            className="size-full object-cover"
          />
        ) : (
          <>
            <div
              className="absolute inset-0 animate-pulse p-3"
              aria-hidden="true"
            >
              <div className="flex items-center gap-2">
                <div className="size-6 rounded-lg bg-muted" />
                <div className="h-2.5 w-24 rounded bg-muted" />
                <div className="ms-auto h-6 w-16 rounded-lg bg-muted" />
              </div>
              <div className="mt-3 space-y-2">
                <div className="h-3 w-1/2 rounded bg-muted" />
                <div className="flex gap-2">
                  <div className="size-10 rounded-lg bg-muted" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-2.5 w-2/3 rounded bg-muted" />
                    <div className="h-2.5 w-1/2 rounded bg-muted" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="size-10 rounded-lg bg-muted" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-2.5 w-3/4 rounded bg-muted" />
                    <div className="h-2.5 w-2/5 rounded bg-muted" />
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (hasVideo) {
                  setPlaying(true);
                } else {
                  setNotice(true);
                }
              }}
              aria-label={`پخش ${guide.title}`}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/40 backdrop-blur-[1px] transition-colors hover:bg-background/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                <Play className="size-5 fill-current" />
              </span>
              <span className="rounded-full bg-card/90 px-2.5 py-1 text-[11px] font-medium text-foreground">
                {hasVideo ? "پخش راهنمای ویدیویی" : "راهنمای ویدیویی به‌زودی"}
              </span>
            </button>
          </>
        )}
      </div>

      {notice && !hasVideo ? (
        <p className="mt-2 rounded-lg bg-accent/60 px-2.5 py-1.5 text-[11px] text-accent-foreground">
          ویدیوی این راهنما به‌زودی منتشر می‌شود؛ تا آن زمان می‌توانید مراحل
          زیر را دنبال کنید.
        </p>
      ) : null}

      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {guide.summary}
      </p>
      <ol className="mt-2 space-y-1 text-xs leading-5 text-muted-foreground">
        {guide.steps.map((step, index) => (
          <li key={step} className="flex items-start gap-1.5">
            <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[10px] font-semibold text-brand">
              {fa(index + 1)}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
