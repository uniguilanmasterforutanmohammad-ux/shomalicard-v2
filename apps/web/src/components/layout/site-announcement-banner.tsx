"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { apiRequest, type SiteAnnouncementData } from "@/lib/api";

export function SiteAnnouncementBanner() {
  const [announcement, setAnnouncement] =
    useState<SiteAnnouncementData | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiRequest<SiteAnnouncementData | null>("/site/announcement")
      .then((data) => {
        if (cancelled || !data) {
          return;
        }
        const key = `site-announcement:${data.id}:${data.expiresAt ?? ""}`;
        try {
          if (window.localStorage.getItem(key) === "1") {
            setDismissed(true);
            return;
          }
        } catch {
          // Ignore storage failures.
        }
        setAnnouncement(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!announcement || dismissed) {
    return null;
  }

  const storageKey = `site-announcement:${announcement.id}:${announcement.expiresAt ?? ""}`;

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage failures.
    }
  }

  return (
    <div className="border-b border-brand/30 bg-brand/10 text-foreground print:hidden">
      <div className="mx-auto flex max-w-7xl items-start gap-2 px-4 py-2.5 text-xs leading-5 sm:items-center sm:px-6 sm:text-sm">
        <Megaphone
          className="mt-0.5 size-4 shrink-0 text-brand sm:mt-0"
          strokeWidth={1.75}
        />
        <p className="min-w-0 flex-1">
          {announcement.message}
          {announcement.link ? (
            <Link
              href={announcement.link}
              className="ms-2 font-semibold text-brand hover:underline"
            >
              مشاهده
            </Link>
          ) : null}
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="بستن اطلاعیه"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
