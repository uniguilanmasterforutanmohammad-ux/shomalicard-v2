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
  ariaHasPopup?: "dialog" | "menu";
  ariaExpanded?: boolean;
}

export interface BottomNavAction {
  label: string;
  icon: LucideIcon;
  href?: string;
  onClick?: () => void;
}

export function BottomNav({
  items,
  value,
  defaultValue,
  onChange,
  action,
  position = "fixed",
  labels = "always",
  ariaLabel = "ناوبری اصلی",
  className,
}: {
  items: BottomNavItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  action?: BottomNavAction;
  position?: "fixed" | "static";
  labels?: "always" | "active";
  ariaLabel?: string;
  className?: string;
}) {
  const [internal, setInternal] = useState(defaultValue ?? items[0]?.value);
  const current = value ?? internal;
  const half = Math.ceil(items.length / 2);

  function select(next: string) {
    if (value === undefined) {
      setInternal(next);
    }
    onChange?.(next);
  }

  function renderItem(item: BottomNavItem) {
    const active = item.value === current;
    const Icon = active && item.activeIcon ? item.activeIcon : item.icon;
    const badge =
      item.badge === true
        ? ""
        : typeof item.badge === "number" && item.badge > 0
          ? item.badge > 99
            ? "۹۹+"
            : fa(item.badge)
          : null;
    const content = (
      <>
        <span
          className={cn(
            "relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200",
            active
              ? "bg-brand/10 text-brand"
              : "text-muted-foreground",
          )}
        >
          <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden />
          {badge !== null ? (
            <span
              className={cn(
                "absolute top-0.5 flex items-center justify-center rounded-full bg-destructive text-[10px] font-bold leading-none text-white ring-2 ring-background",
                badge ? "end-2 h-4 min-w-4 px-1" : "end-3.5 size-2",
              )}
            >
              {badge}
            </span>
          ) : null}
        </span>
        <span
          className={cn(
            "max-w-full truncate text-[11px] leading-4 transition-opacity",
            active
              ? "font-semibold text-foreground"
              : "text-muted-foreground",
            labels === "active" && !active && "sr-only",
          )}
        >
          {item.label}
          {typeof item.badge === "number" && item.badge > 0 ? (
            <span className="sr-only">، {fa(item.badge)} مورد جدید</span>
          ) : null}
        </span>
      </>
    );
    const itemClassName =
      "flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 py-1.5 outline-none focus-visible:[&>span:first-child]:ring-2 focus-visible:[&>span:first-child]:ring-ring";

    return (
      <li key={item.value} className="flex flex-1">
        {item.href ? (
          <Link
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-haspopup={item.ariaHasPopup}
            aria-expanded={item.ariaExpanded}
            onClick={() => select(item.value)}
            className={itemClassName}
          >
            {content}
          </Link>
        ) : (
          <button
            type="button"
            aria-current={active ? "page" : undefined}
            aria-haspopup={item.ariaHasPopup}
            aria-expanded={item.ariaExpanded}
            onClick={() => select(item.value)}
            className={itemClassName}
          >
            {content}
          </button>
        )}
      </li>
    );
  }

  const actionClassName =
    "-mt-5 flex size-14 cursor-pointer items-center justify-center rounded-full bg-brand text-brand-foreground shadow-lg ring-4 ring-background transition-transform duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur",
        position === "fixed" ? "fixed inset-x-0 bottom-0" : "relative",
        className,
      )}
    >
      <ul className="mx-auto flex max-w-lg items-stretch px-1">
        {items.slice(0, action ? half : items.length).map(renderItem)}
        {action ? (
          <li className="flex flex-1 items-start justify-center">
            {action.href ? (
              <Link
                href={action.href}
                aria-label={action.label}
                title={action.label}
                className={actionClassName}
              >
                <action.icon
                  className="size-6"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </Link>
            ) : (
              <button
                type="button"
                onClick={action.onClick}
                className={actionClassName}
                aria-label={action.label}
                title={action.label}
              >
                <action.icon
                  className="size-6"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </button>
            )}
          </li>
        ) : null}
        {action ? items.slice(half).map(renderItem) : null}
      </ul>
    </nav>
  );
}
