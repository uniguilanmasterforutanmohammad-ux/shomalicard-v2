"use client";

import Link from "next/link";
import { LayoutDashboard, Store, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type PanelKey = "user" | "business";

const items: Array<{
  key: PanelKey;
  href: string;
  label: string;
  icon: LucideIcon;
}> = [
  {
    key: "user",
    href: "/dashboard",
    label: "پنل کاربری",
    icon: LayoutDashboard,
  },
  {
    key: "business",
    href: "/business",
    label: "پنل کسب‌وکار",
    icon: Store,
  },
];

export function PanelSwitch({ active }: { active: PanelKey }) {
  return (
    <nav
      aria-label="تغییر پنل"
      className="flex items-center gap-1 rounded-xl bg-muted p-1"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = active === item.key;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
              isActive
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            <span className="hidden md:inline">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
