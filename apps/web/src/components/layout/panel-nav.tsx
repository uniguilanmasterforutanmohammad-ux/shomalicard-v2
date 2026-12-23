"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  FileText,
  Flag,
  LifeBuoy,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  MapPin,
  Megaphone,
  MessageSquare,
  Package,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Tags,
  TrendingUp,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Sidebar, SidebarGroup, SidebarItem } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { hasBusinessAccess } from "@/lib/business-permissions";
import type { BusinessAccess } from "@/lib/api";

type Variant = "user" | "business" | "admin" | "store";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  matchPrefix?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const navByVariant: Record<Exclude<Variant, "business">, NavGroup[]> = {
  user: [
    {
      title: "عمومی",
      items: [{ href: "/dashboard", label: "داشبورد", icon: LayoutDashboard }],
    },
    {
      title: "عضویت‌ها",
      items: [
        {
          href: "/my/businesses",
          label: "عضویت‌های من",
          icon: Users,
          matchPrefix: true,
        },
      ],
    },
    {
      title: "حساب",
      items: [
        {
          href: "/dashboard/inquiries",
          label: "استعلامی‌های من",
          icon: ShieldCheck,
          matchPrefix: true,
        },
        {
          href: "/dashboard/messages",
          label: "پیام‌ها",
          icon: MessageSquare,
        },
        {
          href: "/dashboard/notifications",
          label: "اعلان‌ها",
          icon: Bell,
          matchPrefix: true,
        },
        {
          href: "/dashboard/support",
          label: "پشتیبانی",
          icon: LifeBuoy,
          matchPrefix: true,
        },
        {
          href: "/dashboard/wallet",
          label: "کیف پول",
          icon: Wallet,
          matchPrefix: true,
        },
        {
          href: "/dashboard/transactions",
          label: "تراکنش‌ها",
          icon: Receipt,
          matchPrefix: true,
        },
        { href: "/dashboard/profile", label: "پروفایل", icon: User },
      ],
    },
  ],
  admin: [
    {
      title: "مدیریت",
      items: [
        { href: "/admin", label: "داشبورد", icon: LayoutDashboard },
        {
          href: "/admin/approvals",
          label: "تأییدها",
          icon: ListChecks,
          matchPrefix: true,
        },
        {
          href: "/admin/users",
          label: "کاربران",
          icon: Users,
          matchPrefix: true,
        },
        {
          href: "/admin/businesses",
          label: "کسب‌وکارها",
          icon: Store,
          matchPrefix: true,
        },
        {
          href: "/admin/posts",
          label: "پست‌ها",
          icon: FileText,
          matchPrefix: true,
        },
        {
          href: "/admin/reports",
          label: "گزارش‌ها",
          icon: Flag,
          matchPrefix: true,
        },
        {
          href: "/admin/support",
          label: "پشتیبانی",
          icon: LifeBuoy,
          matchPrefix: true,
        },
      ],
    },
    {
      title: "تنظیمات",
      items: [
        {
          href: "/admin/categories",
          label: "دسته‌بندی‌ها",
          icon: Tags,
          matchPrefix: true,
        },
        {
          href: "/admin/cities",
          label: "شهرها",
          icon: MapPin,
          matchPrefix: true,
        },
        {
          href: "/admin/packages",
          label: "اشتراک‌ها",
          icon: Package,
          matchPrefix: true,
        },
        {
          href: "/admin/boosts",
          label: "افزایش بازدید",
          icon: TrendingUp,
          matchPrefix: true,
        },
        {
          href: "/admin/home-sections",
          label: "کادرهای صفحه اصلی",
          icon: LayoutGrid,
          matchPrefix: true,
        },
        {
          href: "/admin/banner-ads",
          label: "بنرهای تبلیغاتی",
          icon: Megaphone,
          matchPrefix: true,
        },
        {
          href: "/admin/ai-models",
          label: "مدل‌های هوش مصنوعی",
          icon: Sparkles,
          matchPrefix: true,
        },
        {
          href: "/admin/wallets",
          label: "کیف پول‌ها",
          icon: Wallet,
          matchPrefix: true,
        },
        {
          href: "/admin/management-packages",
          label: "بسته‌های مدیریت",
          icon: Wallet,
          matchPrefix: true,
        },
        {
          href: "/admin/inquiries",
          label: "سرویس‌های استعلام",
          icon: Search,
          matchPrefix: true,
        },
        {
          href: "/admin/inquiry-sections",
          label: "بخش‌های استعلام",
          icon: ShieldCheck,
          matchPrefix: true,
        },
        {
          href: "/admin/notifications",
          label: "اعلان‌ها و پیامک",
          icon: Bell,
          matchPrefix: true,
        },
      ],
    },
  ],
  store: [
    {
      title: "فروش",
      items: [
        { href: "/store", label: "داشبورد فروشگاه", icon: LayoutDashboard },
        {
          href: "/store/products",
          label: "محصولات",
          icon: Package,
          matchPrefix: true,
        },
        {
          href: "/store/ai-ads",
          label: "تبلیغ‌ساز هوش مصنوعی",
          icon: Sparkles,
        },
        {
          href: "/store/orders",
          label: "سفارش‌ها",
          icon: Store,
          matchPrefix: true,
        },
      ],
    },
    {
      title: "تنظیمات",
      items: [
        {
          href: "/store/delivery",
          label: "ارسال با رهیاب",
          icon: Package,
          matchPrefix: true,
        },
        {
          href: "/store/settings",
          label: "تنظیمات فروشگاه",
          icon: Store,
          matchPrefix: true,
        },
      ],
    },
  ],
};

const headerByVariant: Record<Variant, string> = {
  user: "حساب کاربری",
  business: "پنل کسب‌وکار",
  admin: "پنل مدیریت",
  store: "فروشگاه من",
};

function businessGroups(
  businessId: string,
  access?: BusinessAccess,
): NavGroup[] {
  const canEdit = hasBusinessAccess(access, "BUSINESS_EDIT");
  const canManageAdmins = hasBusinessAccess(access, "ADMINS_MANAGE");
  const canManagePosts =
    hasBusinessAccess(access, "POSTS_MANAGE") ||
    hasBusinessAccess(access, "POSTS_MODERATE");
  const canManageBoosts = hasBusinessAccess(access, "BOOSTS_MANAGE");
  const canManageBannerAds = hasBusinessAccess(access, "BANNER_ADS_MANAGE");
  const canManageSubscription = hasBusinessAccess(
    access,
    "SUBSCRIPTION_MANAGE",
  );

  const groups: NavGroup[] = [
    {
      title: "مدیریت",
      items: [
        {
          href: `/business/${businessId}`,
          label: "داشبورد کسب‌وکار",
          icon: LayoutDashboard,
        },
        ...(canEdit
          ? [
              {
                href: `/business/${businessId}/edit`,
                label: "ویرایش اطلاعات",
                icon: Building2,
                matchPrefix: true,
              },
            ]
          : []),
        ...(canManageAdmins
          ? [
              {
                href: `/business/${businessId}/admins`,
                label: "ادمین‌ها و دسترسی‌ها",
                icon: ShieldCheck,
                matchPrefix: true,
              },
            ]
          : []),
      ],
    },
  ];

  if (canManagePosts) {
    groups.push({
      title: "محتوا",
      items: [
        {
          href: `/business/${businessId}/posts`,
          label: "پست‌ها",
          icon: FileText,
          matchPrefix: true,
        },
      ],
    });
  }

  const growthItems: NavItem[] = [];
  if (canManageBoosts) {
    growthItems.push({
      href: `/business/${businessId}/boosts`,
      label: "افزایش بازدید",
      icon: TrendingUp,
      matchPrefix: true,
    });
  }
  if (canManageBannerAds) {
    growthItems.push({
      href: `/business/${businessId}/banner-ads`,
      label: "بنر تبلیغاتی",
      icon: Megaphone,
      matchPrefix: true,
    });
  }
  if (growthItems.length > 0) {
    groups.push({ title: "رشد و نمایش", items: growthItems });
  }

  if (canManageSubscription) {
    groups.push({
      title: "اشتراک",
      items: [
        {
          href: `/business/${businessId}/subscription`,
          label: "اشتراک کسب‌وکار",
          icon: Receipt,
          matchPrefix: true,
        },
      ],
    });
  }

  return groups;
}

function businessSelectorGroups(): NavGroup[] {
  return [
    {
      title: "پنل کسب‌وکار",
      items: [
        { href: "/business", label: "کسب‌وکارهای من", icon: Building2 },
        { href: "/business/new", label: "ساخت کسب‌وکار", icon: Plus },
      ],
    },
  ];
}

function isActive(pathname: string, item: NavItem) {
  if (pathname === item.href) {
    return true;
  }
  return Boolean(item.matchPrefix) && pathname.startsWith(`${item.href}/`);
}

export function PanelNav({
  variant,
  businessId,
  access,
  mode = "sidebar",
}: {
  variant: Variant;
  businessId?: string;
  access?: BusinessAccess;
  mode?: "sidebar" | "mobile";
}) {
  const pathname = usePathname();
  const groups =
    variant === "business"
      ? businessId
        ? businessGroups(businessId, access)
        : businessSelectorGroups()
      : navByVariant[variant];

  const header =
    variant === "business" && businessId
      ? "مدیریت کسب‌وکار"
      : headerByVariant[variant];

  if (mode === "mobile") {
    const items = groups.flatMap((group) => group.items);
    return (
      <nav
        aria-label={header}
        className="flex gap-1.5 overflow-x-auto px-4 py-2 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-xs font-medium transition-colors",
                active
                  ? "border-brand bg-brand text-brand-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.75} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <Sidebar
      header={
        <span className="text-sm font-bold">{header}</span>
      }
    >
      {groups.map((group) => (
        <SidebarGroup key={group.title} title={group.title} collapsible>
          {group.items.map((item) => (
            <SidebarItem
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={isActive(pathname, item)}
            />
          ))}
        </SidebarGroup>
      ))}
    </Sidebar>
  );
}
