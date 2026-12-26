"use client";

import Link from "next/link";
import { Wallet } from "lucide-react";
import { cn, formatToman } from "@/lib/utils";

export function WalletChip({
  balance,
  className,
}: {
  balance: number | null | undefined;
  className?: string;
}) {
  const amount = balance ?? 0;
  const tone =
    amount > 0
      ? "text-success"
      : amount < 0
        ? "text-destructive"
        : "text-muted-foreground";

  return (
    <Link
      href="/dashboard/wallet"
      aria-label="کیف پول"
      title={`کیف پول: ${formatToman(amount)}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      <Wallet className="size-4 shrink-0" strokeWidth={1.75} />
      <span
        className={cn(
          "hidden whitespace-nowrap text-xs font-semibold sm:inline",
          tone,
        )}
      >
        {amount > 0 ? "+" : ""}
        {formatToman(amount)}
      </span>
    </Link>
  );
}
