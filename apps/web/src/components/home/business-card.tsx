import Link from "next/link";
import { BadgeCheck, MapPin, Store } from "lucide-react";
import { BoostIcon } from "@/components/business/boost-icon";
import type { BusinessCardData } from "@/lib/api";

export function BusinessCard({ business }: { business: BusinessCardData }) {
  if (business.houseAd) {
    return null;
  }
  const code = business.publicCode ?? business.slug;
  return (
    <Link
      href={`/businesses/${code}`}
      className="overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-brand/50"
    >
      <div className="relative h-28 bg-muted">
        {business.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={business.coverUrl}
            alt={business.name}
            className="size-full object-cover"
          />
        ) : null}
      </div>
      <div className="flex items-center gap-3 p-4">
        <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground">
          {business.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.logoUrl}
              alt={business.name}
              className="size-full object-cover"
            />
          ) : (
            <Store className="size-6" strokeWidth={1.75} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <h3 className="truncate text-sm font-semibold">{business.name}</h3>
            {business.adPlacement ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand">
                <BoostIcon
                  slug={
                    business.boost?.slug ??
                    (business.adPlacement === "top" ? "top-ad" : "in-list-ad")
                  }
                  className="size-3"
                />
                تبلیغات
              </span>
            ) : null}
            {business.isVerified ? (
              <BadgeCheck className="size-4 shrink-0 text-brand" strokeWidth={1.75} />
            ) : null}
            {business.boost && !business.adPlacement ? (
              business.boost.slug === "featured" ? (
                <span
                  title={business.boost.label}
                  aria-label={business.boost.label}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand"
                >
                  <BoostIcon slug={business.boost.slug} className="size-3" />
                  ویژه
                </span>
              ) : (
                <span
                  title={business.boost.label}
                  aria-label={business.boost.label}
                  className="inline-flex shrink-0 items-center text-success"
                >
                  <BoostIcon slug={business.boost.slug} className="size-4" />
                </span>
              )
            ) : null}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {business.category?.name ?? "بدون دسته‌بندی"}
          </p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
            <MapPin className="size-3" strokeWidth={1.75} />
            {business.city?.name || "بدون شهر"}
          </p>
        </div>
      </div>
    </Link>
  );
}
