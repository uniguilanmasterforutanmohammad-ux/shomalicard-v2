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
        "rounded-2xl border border-mustard-foreground/20 bg-mustard p-4 text-mustard-foreground shadow-sm",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center">
        <div
          className="size-28 shrink-0 overflow-hidden rounded-xl border border-mustard-foreground/20 bg-white p-1 [&_svg]:size-full"
          aria-label="کد QR"
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />
        <div className="min-w-0 flex-1 space-y-2 text-center sm:text-start">
          <p className="text-sm font-semibold">اشتراک‌گذاری</p>
          <p
            dir="ltr"
            className="truncate rounded-lg border border-mustard-foreground/20 bg-white/40 px-2.5 py-1.5 text-xs text-mustard-foreground/80"
          >
            {url}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              size="sm"
              onClick={share}
              className="bg-mustard-foreground text-mustard hover:bg-mustard-foreground/90"
            >
              <Share2 className="size-4" />
              اشتراک‌گذاری
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={copyLink}
              className="border-mustard-foreground/30 bg-white/40 text-mustard-foreground hover:bg-white/60"
            >
              {copied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
              {copied ? "کپی شد" : "کپی لینک"}
            </Button>
          </div>
          {shareMessage ? (
            <p className="text-xs text-mustard-foreground/80">{shareMessage}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
