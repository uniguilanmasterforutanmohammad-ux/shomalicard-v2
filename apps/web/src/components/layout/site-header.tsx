"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { logout } from "@/lib/api";
import { displayNameForUser, useSession } from "@/lib/use-session";
import { cn, formatToman } from "@/lib/utils";
import { NotificationBell } from "../notifications/notification-bell";
import { Avatar } from "../ui/avatar";
import { Button } from "../ui/button";
import { ThemeToggle } from "../ui/theme-toggle";
import { SiteAnnouncementBanner } from "./site-announcement-banner";
import { PublicBottomNav } from "./public-bottom-nav";
import { WalletChip } from "./wallet-chip";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const router = useRouter();
  const { user, loading } = useSession();
  const isAdmin = user?.role === "ADMIN";
  const avatarHref = isAdmin ? "/admin" : "/dashboard";
  const displayName = user ? displayNameForUser(user) : "";

  const links = [
    { href: "/", label: "صفحه اصلی" },
    { href: "/feed", label: "پست" },
    { href: "/businesses", label: "کسب‌وکارها" },
    { href: "/business-cards", label: "کارت ویزیت‌ها" },
  ];

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    setOpen(false);
    router.replace("/");
    router.refresh();
  }

  return (
    <>
      <SiteAnnouncementBanner />
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold">
          <span className="rounded-lg bg-primary p-1.5 text-primary-foreground">
            <Briefcase className="size-4" strokeWidth={2} />
          </span>
          شمالی‌کارت
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <ThemeToggle />
          {user ? (
            <>
              {!isAdmin ? (
                <Link
                  href="/business/new"
                  aria-label="ساخت کسب‌وکار جدید"
                  title="ساخت کسب‌وکار جدید"
                  className="hidden size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
                >
                  <Plus className="size-4" strokeWidth={1.75} />
                </Link>
              ) : null}
              <WalletChip balance={user.wallet?.balance} />
              {isAdmin ? (
                <Link href="/admin" className="hidden lg:block">
                  <Button size="sm" variant="outline">
                    <LayoutDashboard className="size-4" />
                    پنل مدیریت
                  </Button>
                </Link>
              ) : (
                <div className="hidden items-center gap-2 lg:flex">
                  <Link href="/dashboard">
                    <Button size="sm" variant="outline">
                      <LayoutDashboard className="size-4" />
                      پنل کاربری
                    </Button>
                  </Link>
                  <Link href="/business">
                    <Button size="sm">
                      <Store className="size-4" />
                      پنل کسب‌وکار
                    </Button>
                  </Link>
                </div>
              )}
              <Link
                href={avatarHref}
                className="hidden items-center gap-2 rounded-xl px-1 py-1 transition-colors hover:bg-muted sm:flex"
              >
                <Avatar
                  name={user.fullName || user.phone || "کاربر"}
                  className="size-9"
                />
                <span className="hidden text-xs leading-tight lg:block">
                  <span className="block font-medium">{displayName}</span>
                  <span className="block text-muted-foreground">
                    {isAdmin ? "ادمین" : "حساب کاربری"}
                  </span>
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="خروج"
                aria-label="خروج"
                className="hidden size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60 sm:inline-flex"
              >
                <LogOut className="size-4" strokeWidth={1.75} />
              </button>
            </>
          ) : loading ? (
            <span className="hidden size-9 animate-pulse rounded-full bg-muted sm:block" />
          ) : (
            <Link href="/login" className="hidden sm:block">
              <Button size="sm">ورود / ثبت‌نام</Button>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label="منو"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-border bg-background lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                {isAdmin ? (
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    <LayoutDashboard className="size-4" strokeWidth={1.75} />
                    ورود به پنل مدیریت
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/business/new"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
                    >
                      <Plus className="size-4" strokeWidth={1.75} />
                      ساخت کسب‌وکار جدید
                    </Link>
                    <Link
                      href="/dashboard"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
                    >
                      <LayoutDashboard className="size-4" strokeWidth={1.75} />
                      ورود به پنل کاربری
                    </Link>
                    <Link
                      href="/business"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
                    >
                      <Store className="size-4" strokeWidth={1.75} />
                      ورود به پنل کسب‌وکار
                    </Link>
                  </>
                )}
                <Link
                  href="/dashboard/wallet"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
                >
                  <span className="flex items-center gap-2">
                    <Wallet className="size-4" strokeWidth={1.75} />
                    کیف پول
                  </span>
                  <span
                    className={cn(
                      "text-xs font-semibold",
                      (user.wallet?.balance ?? 0) > 0
                        ? "text-success"
                        : (user.wallet?.balance ?? 0) < 0
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {(user.wallet?.balance ?? 0) > 0 ? "+" : ""}
                    {formatToman(user.wallet?.balance ?? 0)}
                  </span>
                </Link>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2">
                  <Link
                    href={avatarHref}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 text-sm font-medium"
                  >
                    <Avatar
                      name={user.fullName || user.phone || "کاربر"}
                      className="size-8"
                    />
                    {displayName}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-60"
                  >
                    <LogOut className="size-4" strokeWidth={1.75} />
                    خروج
                  </button>
                </div>
              </>
            ) : loading ? (
              <div className="mt-2 h-9 animate-pulse rounded-xl bg-muted" />
            ) : (
              <Link href="/login" className="mt-2" onClick={() => setOpen(false)}>
                <Button size="sm" className="w-full">
                  ورود / ثبت‌نام
                </Button>
              </Link>
            )}
          </nav>
        </div>
      ) : null}
      </header>
      <PublicBottomNav />
    </>
  );
}
