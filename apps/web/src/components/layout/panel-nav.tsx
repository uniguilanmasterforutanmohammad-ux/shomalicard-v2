"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  Building2,
  FileText,
  Flag,
  History,
  KeyRound,
  LifeBuoy,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  MapPin,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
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
  X,
  type LucideIcon,
} from "lucide-react";
import { BottomNav, type BottomNavItem } from "@/components/ui/bottom-nav";
import { Sidebar, SidebarGroup, SidebarItem } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { hasBusinessAccess } from "@/lib/business-permissions";
import type { BusinessAccess } from "@/lib/api";

type Variant = "user" | "business" | "admin" | "store";

interface NavItem {
  href: string;
  label: string;
  mobileLabel?: string;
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
      items: [
        { href: "/dashboard", label: "داشبورد", icon: LayoutDashboard },
        {
          href: "/dashboard/activity",
          label: "فعالیت‌های من",
          icon: Activity,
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
        { href: "/dashboard/profile", label: "پروفایل", icon: User },
        {
          href: "/dashboard/profile#security",
          label: "امنیت",
          icon: ShieldCheck,
        },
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
        {
          href: "/admin/audit-log",
          label: "تاریخچه سیستم",
          icon: History,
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
          href: "/admin/platform-accounts",
          label: "حساب‌های پلتفرم",
          icon: KeyRound,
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
        {
          href: "/store",
          label: "داشبورد فروشگاه",
          mobileLabel: "داشبورد",
          icon: LayoutDashboard,
        },
        {
          href: "/store/products",
          label: "محصولات",
          icon: Package,
          matchPrefix: true,
        },
        {
          href: "/store/ai-ads",
          label: "تبلیغ‌ساز هوش مصنوعی",
          mobileLabel: "تبلیغ‌ساز",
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
          mobileLabel: "ارسال",
          icon: Package,
          matchPrefix: true,
        },
        {
          href: "/store/settings",
          label: "تنظیمات فروشگاه",
          mobileLabel: "تنظیمات",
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

const mobilePriorityByVariant: Record<
  Exclude<Variant, "business">,
  string[]
> = {
  user: [
    "/dashboard",
    "/dashboard/inquiries",
    "/dashboard/wallet",
    "/dashboard/profile",
    "/dashboard/activity",
    "/dashboard/notifications",
  ],
  admin: [
    "/admin",
    "/admin/approvals",
    "/admin/users",
    "/admin/businesses",
    "/admin/support",
  ],
  store: [
    "/store",
    "/store/products",
    "/store/orders",
    "/store/ai-ads",
    "/store/settings",
  ],
};

function businessMobilePriority(businessId: string): string[] {
  return [
    `/business/${businessId}`,
    `/business/${businessId}/posts`,
    `/business/${businessId}/transactions`,
    `/business/${businessId}/boosts`,
    `/business/${businessId}/subscription`,
    `/business/${businessId}/admins`,
    `/business/${businessId}/edit`,
  ];
}

function pickMobileItems(
  items: NavItem[],
  priority: string[],
  limit: number,
): NavItem[] {
  const byHref = new Map(items.map((item) => [item.href, item]));
  const picked: NavItem[] = [];

  for (const href of priority) {
    const item = byHref.get(href);
    if (item && !picked.some((pickedItem) => pickedItem.href === item.href)) {
      picked.push(item);
    }
    if (picked.length >= limit) {
      return picked;
    }
  }

  for (const item of items) {
    if (picked.length >= limit) {
      break;
    }
    if (!picked.some((pickedItem) => pickedItem.href === item.href)) {
      picked.push(item);
    }
  }

  return picked;
}

interface MobileNavConfig {
  items: NavItem[];
  action?: { label: string; href: string; icon: LucideIcon };
  hasMore: boolean;
}

function buildMobileNavConfig({
  variant,
  businessId,
  groups,
  canCreatePost,
}: {
  variant: Variant;
  businessId?: string;
  groups: NavGroup[];
  canCreatePost: boolean;
}): MobileNavConfig {
  const allItems = groups.flatMap((group) => group.items);

  if (variant === "user") {
    const items = pickMobileItems(
      allItems,
      mobilePriorityByVariant.user,
      4,
    );
    return {
      items,
      hasMore: allItems.length > items.length,
    };
  }

  const action =
    variant === "business" && businessId && canCreatePost
      ? {
          label: "ثبت پست",
          href: `/business/${businessId}/posts`,
          icon: Plus,
        }
      : undefined;
  const priority =
    variant === "business"
      ? businessId
        ? businessMobilePriority(businessId)
        : ["/business", "/business/new"]
      : mobilePriorityByVariant[variant];
  const candidates = action
    ? allItems.filter((item) => item.href !== action.href)
    : allItems;
  const slotLimit = action ? 4 : 5;
  let items = pickMobileItems(candidates, priority, slotLimit);
  const hasMore = allItems.length > items.length + (action ? 1 : 0);

  if (hasMore) {
    items = items.slice(0, slotLimit - 1);
  }

  return { items, action, hasMore };
}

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
          mobileLabel: "داشبورد",
          icon: LayoutDashboard,
        },
        ...(canEdit
          ? [
              {
                href: `/business/${businessId}/edit`,
                label: "ویرایش اطلاعات",
                mobileLabel: "ویرایش",
                icon: Building2,
                matchPrefix: true,
              },
            ]
          : []),
        {
          href: `/business/${businessId}/transactions`,
          label: "تراکنش‌ها",
          icon: Receipt,
          matchPrefix: true,
        },
        ...(canManageAdmins
          ? [
              {
                href: `/business/${businessId}/admins`,
                label: "ادمین‌ها و دسترسی‌ها",
                mobileLabel: "ادمین‌ها",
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
      mobileLabel: "بازدید",
      icon: TrendingUp,
      matchPrefix: true,
    });
  }
  if (canManageBannerAds) {
    growthItems.push({
      href: `/business/${businessId}/banner-ads`,
      label: "بنر تبلیغاتی",
      mobileLabel: "بنر",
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
          mobileLabel: "اشتراک",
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
        {
          href: "/business",
          label: "کسب‌وکارهای من",
          mobileLabel: "کسب‌وکارها",
          icon: Building2,
        },
        {
          href: "/business/new",
          label: "ساخت کسب‌وکار",
          mobileLabel: "ثبت کسب‌وکار",
          icon: Plus,
        },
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

function MobileNavSheet({
  open,
  onClose,
  title,
  groups,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  groups: NavGroup[];
  pathname: string;
}) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`ناوبری ${title}`}
      className="fixed inset-0 z-50 lg:hidden print:hidden"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/45 backdrop-blur-[2px]"
      />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-h-[min(78dvh,34rem)] overflow-hidden rounded-t-3xl border-t border-border bg-background shadow-2xl sm:max-w-2xl sm:rounded-t-3xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-bold">{title}</p>
            <p className="text-[11px] text-muted-foreground">
              همهٔ بخش‌های پنل
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="inline-flex size-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="max-h-[calc(min(78dvh,34rem)-4.25rem)] overflow-y-auto px-4 py-3">
          {groups.map((group) => (
            <section key={group.title} className="mb-5 last:mb-0">
              <h2 className="mb-1.5 px-1 text-[11px] font-medium text-muted-foreground">
                {group.title}
              </h2>
              <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(pathname, item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                          active
                            ? "border-brand/30 bg-brand/10 text-brand"
                            : "border-border bg-card text-foreground hover:bg-muted",
                        )}
                      >
                        <Icon
                          className="size-4 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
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
  const [moreOpen, setMoreOpen] = useState(false);
  const groups =
    variant === "business"
      ? businessId
        ? businessGroups(businessId, access)
        : businessSelectorGroups()
      : navByVariant[variant];
  const canCreatePost =
    variant === "business" &&
    Boolean(businessId) &&
    hasBusinessAccess(access, "POSTS_MANAGE");

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname, variant, businessId]);

  const header =
    variant === "business" && businessId
      ? "مدیریت کسب‌وکار"
      : headerByVariant[variant];

  if (mode === "mobile") {
    const mobile = buildMobileNavConfig({
      variant,
      businessId,
      groups,
      canCreatePost,
    });
    const activePrimary = mobile.items.find((item) =>
      isActive(pathname, item),
    );
    const activeValue = activePrimary?.href ?? "";
    const bottomItems: BottomNavItem[] = mobile.items.map((item) => ({
      value: item.href,
      label: item.mobileLabel ?? item.label,
      icon: item.icon,
      href: item.href,
    }));

    if (mobile.hasMore) {
      bottomItems.push({
        value: "__more",
        label: "بیشتر",
        icon: MoreHorizontal,
        ariaHasPopup: "dialog",
        ariaExpanded: moreOpen,
      });
    }

    return (
      <>
        <BottomNav
          ariaLabel={header}
          items={bottomItems}
          value={activeValue}
          action={
            mobile.action
              ? {
                  label: mobile.action.label,
                  href: mobile.action.href,
                  icon: mobile.action.icon,
                }
              : undefined
          }
          onChange={(next) => {
            if (next === "__more") {
              setMoreOpen(true);
            }
          }}
        />
        <MobileNavSheet
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          title={header}
          groups={groups}
          pathname={pathname}
        />
      </>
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
