export interface HouseAdInfo {
  id: string;
  kind: "boost" | "subscription" | "combined";
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
  icon: "boost" | "subscription" | "combined";
}

/**
 * Promotional slots shown inside public business lists. They always fill the
 * admin-defined in-list ad interval even when no business bought the
 * `in-list-ad` package, and promote boost packages plus the pro subscription.
 */
export function buildHouseAdPool(): HouseAdInfo[] {
  return [
    {
      id: "house-ad-boosts",
      kind: "boost",
      badge: "تبلیغات",
      title: "بسته‌های افزایش بازدید",
      description:
        "کسب‌وکار خود را در صدر لیست‌ها و کارت‌ها ببینید و بازدید بیشتری بگیرید.",
      ctaLabel: "مشاهده بسته‌های افزایش بازدید",
      href: "/business",
      icon: "boost",
    },
    {
      id: "house-ad-subscription",
      kind: "subscription",
      badge: "تبلیغات",
      title: "اشتراک حرفه‌ای",
      description:
        "فروشگاه آنلاین، مدیریت محصولات و ابزارهای پیشرفته کسب‌وکار را فعال کنید.",
      ctaLabel: "فعال‌سازی اشتراک حرفه‌ای",
      href: "/business",
      icon: "subscription",
    },
    {
      id: "house-ad-combined",
      kind: "combined",
      badge: "تبلیغات",
      title: "رشد سریع کسب‌وکار",
      description:
        "ترکیب بسته‌های افزایش بازدید و اشتراک حرفه‌ای برای دیده‌شدن بیشتر و مدیریت کامل.",
      ctaLabel: "شروع رشد کسب‌وکار",
      href: "/business",
      icon: "combined",
    },
  ];
}
