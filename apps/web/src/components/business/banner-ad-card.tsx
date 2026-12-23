"use client";

import { useEffect, useRef } from "react";
import { apiRequest, type PublicBannerAdData } from "@/lib/api";
import { cn } from "@/lib/utils";

export function BannerFrame({
  html,
  title,
  className,
}: {
  html: string;
  title: string;
  className?: string;
}) {
  return (
    <iframe
      title={title}
      srcDoc={html}
      sandbox=""
      className={cn(
        "pointer-events-none h-full w-full border-0 bg-transparent",
        className,
      )}
    />
  );
}

export function BannerPreview({
  html,
  title,
  className,
}: {
  html: string;
  title: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative aspect-square overflow-hidden rounded-xl border border-border bg-muted",
        className,
      )}
    >
      <BannerFrame html={html} title={title} />
    </div>
  );
}

export function BannerAdCard({
  ad,
  path,
  citySlug,
  categorySlug,
}: {
  ad: PublicBannerAdData;
  path: string;
  citySlug: string;
  categorySlug: string;
}) {
  const impressionKey = `${ad.id}|${path}|${citySlug}|${categorySlug}`;
  const impressionTracked = useRef<string | null>(null);

  useEffect(() => {
    if (impressionTracked.current === impressionKey) {
      return;
    }
    impressionTracked.current = impressionKey;
    void apiRequest(`/banner-ads/${ad.id}/impression`, {
      method: "POST",
      body: JSON.stringify({ path, citySlug, categorySlug }),
    }).catch(() => undefined);
  }, [ad.id, categorySlug, citySlug, impressionKey, path]);

  function trackClick() {
    return apiRequest(`/banner-ads/${ad.id}/click`, {
      method: "POST",
      body: JSON.stringify({ path, citySlug, categorySlug }),
    }).catch(() => undefined);
  }

  const external = Boolean(
    ad.targetUrl && /^https?:\/\//i.test(ad.targetUrl),
  );

  return (
    <article data-code={`banner-${ad.id}`} className="relative w-full overflow-hidden">
      <div className="relative aspect-square w-full overflow-hidden">
        <BannerFrame html={ad.html} title={ad.title} />
        {ad.targetUrl ? (
          <a
            href={ad.targetUrl}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            onClick={(event) => {
              if (!external && ad.targetUrl) {
                event.preventDefault();
                const target = ad.targetUrl;
                void trackClick().finally(() => {
                  window.location.assign(target);
                });
                return;
              }
              void trackClick();
            }}
            aria-label={`مشاهده تبلیغ ${ad.title}`}
            className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          />
        ) : null}
      </div>
    </article>
  );
}
