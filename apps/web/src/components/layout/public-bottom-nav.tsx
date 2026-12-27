"use client";

import { usePathname } from "next/navigation";
import {
  Building2,
  CreditCard,
  Home,
  LayoutDashboard,
  LogIn,
  Newspaper,
} from "lucide-react";
import { BottomNav, type BottomNavItem } from "@/components/ui/bottom-nav";
import { panelPathForRole, useSession } from "@/lib/use-session";

function isItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicBottomNav() {
  const pathname = usePathname();
  const { user } = useSession();

  const panelHref = panelPathForRole(user?.role);
  const items: BottomNavItem[] = [
    { value: "/", label: "خانه", icon: Home, href: "/" },
    { value: "/feed", label: "پست", icon: Newspaper, href: "/feed" },
    {
      value: "/businesses",
      label: "کسب‌وکارها",
      icon: Building2,
      href: "/businesses",
    },
    {
      value: "/business-cards",
      label: "کارت ویزیت",
      icon: CreditCard,
      href: "/business-cards",
    },
    user
      ? {
          value: panelHref,
          label: "پنل",
          icon: LayoutDashboard,
          href: panelHref,
        }
      : { value: "/login", label: "ورود", icon: LogIn, href: "/login" },
  ];

  const activeValue =
    items.find((item) => isItemActive(pathname, item.value))?.value ?? "";

  return (
    <BottomNav
      ariaLabel="ناوبری سایت"
      items={items}
      value={activeValue}
      className="lg:hidden print:hidden"
    />
  );
}
