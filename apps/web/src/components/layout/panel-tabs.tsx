"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PanelTab<T extends string> {
  key: T;
  label: string;
  icon: LucideIcon;
}

export function PanelTabs<T extends string>({
  tabs,
  value,
  onChange,
  trailing,
}: {
  tabs: ReadonlyArray<PanelTab<T>>;
  value: T;
  onChange: (key: T) => void;
  trailing?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/30 p-1">
      {tabs.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
              value === item.key
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {item.label}
          </button>
        );
      })}
      {trailing}
    </div>
  );
}
