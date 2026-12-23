"use client";

import { useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ShareCardBox({
  path,
  className,
}: {
  path: string;
  className?: string;
}) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    setUrl(`${window.location.origin}${path}`);
  }, [path]);

  const qrSvg = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [url]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setShareMessage("کپی لینک ناموفق بود");
    }
  }

  async function share() {
    setShareMessage("");
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "شمالی‌کارت", url });
        return;
      }
      await copyLink();
      setShareMessage("لینک کپی شد");
    } catch {
      // User dismissed the native share sheet; nothing to do.
    }
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card p-4 shadow-sm",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center">
        <div
          className="size-28 shrink-0 overflow-hidden rounded-xl border border-border bg-white p-1 [&_svg]:size-full"
          aria-label="کد QR"
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />
        <div className="min-w-0 flex-1 space-y-2 text-center sm:text-start">
          <p className="text-sm font-semibold">اشتراک‌گذاری</p>
          <p
            dir="ltr"
            className="truncate rounded-lg border border-border bg-muted px-2.5 py-1.5 text-xs text-muted-foreground"
          >
            {url}
          </p>
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
            <Button type="button" size="sm" onClick={share}>
              <Share2 className="size-4" />
              اشتراک‌گذاری
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={copyLink}>
              {copied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {copied ? "کپی شد" : "کپی لینک"}
            </Button>
          </div>
          {shareMessage ? (
            <p className="text-xs text-muted-foreground">{shareMessage}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
