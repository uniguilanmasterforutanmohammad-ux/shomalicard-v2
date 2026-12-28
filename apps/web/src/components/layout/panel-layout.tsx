"use client";

import Link from "next/link";
import { Briefcase, Plus } from "lucide-react";
import { Avatar } from "../ui/avatar";
import { PasskeyPromptGate } from "../auth/passkey-prompt-gate";
import { NotificationBell } from "../notifications/notification-bell";
import { ThemeToggle } from "../ui/theme-toggle";
import { LogoutButton } from "./logout-button";
import { PanelNav } from "./panel-nav";
import { PanelSwitch } from "./panel-switch";
import { SiteAnnouncementBanner } from "./site-announcement-banner";
import { WalletChip } from "./wallet-chip";
import { useBusinessAccess } from "@/lib/business-access";
import { useSession } from "@/lib/use-session";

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
  const { user } = useSession();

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
            {variant !== "admin" ? (
              <Link
                href="/business/new"
                aria-label="ساخت کسب‌وکار جدید"
                title="ساخت کسب‌وکار جدید"
                className="hidden size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
              >
                <Plus className="size-4" strokeWidth={1.75} />
              </Link>
            ) : null}
            <WalletChip balance={user?.wallet?.balance} />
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
        <div className="lg:hidden print:hidden">
          <PanelNav
            variant={variant}
            businessId={businessId}
            access={access}
            mode="mobile"
          />
        </div>

        <div className="flex flex-col gap-6 px-4 py-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:flex-row lg:pb-6 print:block print:p-0">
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
      <PasskeyPromptGate />
    </div>
  );
}
