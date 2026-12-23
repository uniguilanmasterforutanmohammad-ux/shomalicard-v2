"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  LayoutDashboard,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { Avatar } from "../ui/avatar";
import { BottomNav, type BottomNavItem } from "../ui/bottom-nav";
import { NotificationBell } from "../notifications/notification-bell";
import { ThemeToggle } from "../ui/theme-toggle";
import { LogoutButton } from "./logout-button";
import { PanelNav } from "./panel-nav";
import { PanelSwitch } from "./panel-switch";
import { SiteAnnouncementBanner } from "./site-announcement-banner";
import { useBusinessAccess } from "@/lib/business-access";
import { cn } from "@/lib/utils";

const userBottomItems: BottomNavItem[] = [
  {
    value: "dashboard",
    label: "داشبورد",
    icon: LayoutDashboard,
    href: "/dashboard",
  },
  {
    value: "inquiries",
    label: "استعلام‌ها",
    icon: ShieldCheck,
    href: "/dashboard/inquiries",
  },
  {
    value: "wallet",
    label: "کیف پول",
    icon: Wallet,
    href: "/dashboard/wallet",
  },
  {
    value: "notifications",
    label: "اعلان‌ها",
    icon: Bell,
    href: "/dashboard/notifications",
  },
  {
    value: "profile",
    label: "پروفایل",
    icon: User,
    href: "/dashboard/profile",
  },
];

function activeUserBottomValue(pathname: string): string {
  if (pathname === "/dashboard") {
    return "dashboard";
  }
  if (pathname.startsWith("/dashboard/inquiries")) {
    return "inquiries";
  }
  if (pathname.startsWith("/dashboard/wallet")) {
    return "wallet";
  }
  if (pathname.startsWith("/dashboard/notifications")) {
    return "notifications";
  }
  if (pathname.startsWith("/dashboard/profile")) {
    return "profile";
  }
  return "";
}

export function PanelLayout({
  variant,
  title,
  subtitle,
  userName,
  roleLabel,
  businessId,
  children,
}: {
  variant: "user" | "business" | "admin" | "store";
  title: string;
  subtitle?: string;
  userName: string;
  roleLabel: string;
  businessId?: string;
  children: React.ReactNode;
}) {
  const access = useBusinessAccess(
    variant === "business" ? businessId : undefined,
  );
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-background">
      <SiteAnnouncementBanner />
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 font-bold"
          >
            <span className="rounded-lg bg-primary p-1.5 text-primary-foreground">
              <Briefcase className="size-4" strokeWidth={2} />
            </span>
            <span className="truncate">شمالی‌کارت</span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            {variant !== "admin" ? (
              <div className="hidden sm:block">
                <PanelSwitch
                  active={variant === "store" ? "business" : variant}
                />
              </div>
            ) : null}
            <NotificationBell />
            <ThemeToggle />
            <LogoutButton />
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar name={userName} className="size-9" />
              <div className="hidden text-xs leading-tight sm:block">
                <p className="font-medium">{userName}</p>
                <p className="text-muted-foreground">{roleLabel}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl">
        {variant === "user" ? (
          <div className="lg:hidden print:hidden">
            <BottomNav
              items={userBottomItems}
              value={activeUserBottomValue(pathname)}
            />
          </div>
        ) : (
          <div className="sticky top-16 z-20 border-b border-border bg-background/90 backdrop-blur lg:hidden print:hidden">
            <PanelNav
              variant={variant}
              businessId={businessId}
              access={access}
              mode="mobile"
            />
          </div>
        )}

        <div
          className={cn(
            "flex flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row print:block print:p-0",
            variant === "user" && "pb-24 lg:pb-6",
          )}
        >
          <div className="hidden lg:block lg:w-52 lg:shrink-0 print:hidden">
            <div className="lg:sticky lg:top-24">
              <PanelNav
                variant={variant}
                businessId={businessId}
                access={access}
              />
            </div>
          </div>
          <main className="min-w-0 flex-1">
            <div className="mb-6 print:hidden">
              <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
              {subtitle ? (
                <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
