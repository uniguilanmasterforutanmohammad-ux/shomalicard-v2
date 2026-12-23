"use client";

import { useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn, fa } from "@/lib/utils";

export interface BottomNavItem {
  value: string;
  label: string;
  icon: LucideIcon;
  activeIcon?: LucideIcon;
  badge?: number | boolean;
  href?: string;
}

export function BottomNav({
  items,
  value,
  defaultValue,
  onChange,
  action,
  position = "fixed",
  labels = "always",
  className,
}: {
  items: BottomNavItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  action?: { label: string; icon: LucideIcon; onClick: () => void };
  position?: "fixed" | "static";
  labels?: "always" | "active";
  className?: string;
}) {
  const [internal, setInternal] = useState(defaultValue ?? "");
  const selected = value !== undefined ? value : internal;

  function select(next: string) {
    if (value === undefined) {
      setInternal(next);
    }
    onChange?.(next);
  }

  return (
    <nav
      aria-label="ناوبری اصلی"
      className={cn(
        "z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur",
        position === "fixed" && "fixed inset-x-0 bottom-0",
        className,
      )}
    >
      <ul className="mx-auto flex max-w-lg items-stretch px-1">
        {items.map((item) => {
          const active = selected === item.value;
          const Icon = active && item.activeIcon ? item.activeIcon : item.icon;
          const content = (
            <>
              <span
                className={cn(
                  "relative flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                  active
                    ? "bg-brand/10 text-brand"
                    : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" strokeWidth={1.75} />
                {item.badge === true ? (
                  <span className="absolute top-1 end-3 size-2 rounded-full bg-destructive" />
                ) : typeof item.badge === "number" && item.badge > 0 ? (
                  <span className="absolute -top-0.5 end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                    {fa(item.badge)}
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  "text-[11px] leading-none",
                  active ? "font-semibold text-foreground" : "text-muted-foreground",
                  labels === "active" && !active && "sr-only",
                )}
              >
                {item.label}
              </span>
            </>
          );
          return (
            <li key={item.value} className="flex-1">
              {item.href ? (
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => select(item.value)}
                  className="flex w-full flex-col items-center gap-1 py-2"
                >
                  {content}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => select(item.value)}
                  className="flex w-full flex-col items-center gap-1 py-2"
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
        {action ? (
          <li className="flex flex-1 items-start justify-center">
            <button
              type="button"
              onClick={action.onClick}
              className="-mt-5 flex size-14 flex-col items-center justify-center rounded-full bg-brand text-brand-foreground shadow-lg"
              aria-label={action.label}
              title={action.label}
            >
              <action.icon className="size-6" strokeWidth={1.75} />
            </button>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
