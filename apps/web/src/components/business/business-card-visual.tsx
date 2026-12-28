import { MapPin, Phone, Store } from "lucide-react";
import { BoostBadge } from "./boost-badge";
import { StarRating } from "@/components/ui/star-rating";
import { SocialIcon } from "@/components/ui/social-icon";
import { socialLinkList } from "@/lib/social";
import type { BusinessDetailData } from "@/lib/api";
import { cn, fa } from "@/lib/utils";

export function BusinessCardVisual({
  business,
  className,
  titleAs: Title = "h2",
}: {
  business: BusinessDetailData;
  className?: string;
  titleAs?: "h1" | "h2";
}) {
  const links = socialLinkList(business.socialLinks);

  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-3xl border border-border bg-card shadow-xl",
        className,
      )}
    >
      <div className="relative h-28 bg-brand/90">
        {business.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={business.coverUrl}
            alt={business.name}
            width={400}
            height={112}
            loading="lazy"
            decoding="async"
            className="size-full object-cover opacity-80"
          />
        ) : null}
      </div>
      <div className="px-5 pb-6 text-center">
        <span className="-mt-10 mx-auto flex size-20 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-accent text-accent-foreground">
          {business.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.logoUrl}
              alt={business.name}
              width={80}
              height={80}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <Store className="size-8" strokeWidth={1.6} />
          )}
        </span>
        <div className="mt-3 flex items-center justify-center gap-1.5">
          <Title className="text-lg font-bold">{business.name}</Title>
          {business.boost ? (
            <BoostBadge
              slug={business.boost.slug}
              label={business.boost.label}
            />
          ) : null}
        </div>
        {business.managerName ? (
          <p className="text-xs text-muted-foreground">
            به مدیریت {business.managerName}
          </p>
        ) : null}
        {business.category ? (
          <p className="mt-1 text-xs text-brand">{business.category.name}</p>
        ) : null}
        {business.reviewCount ? (
          <div className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <StarRating value={business.ratingAverage ?? 0} />
            <span>
              {fa((business.ratingAverage ?? 0).toFixed(1))} ({fa(business.reviewCount)})
            </span>
          </div>
        ) : null}

        <div className="mt-4 space-y-2 text-sm">
          {business.phone ? (
            <a
              href={`tel:${business.phone}`}
              className="flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 hover:bg-muted"
            >
              <Phone className="size-4 text-brand" strokeWidth={1.75} />
              <span dir="ltr">{business.phone}</span>
            </a>
          ) : null}
          {business.address ? (
            <p className="flex items-start justify-center gap-2 rounded-xl border border-border px-3 py-2 text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={1.75} />
              <span>{business.address}</span>
            </p>
          ) : null}
        </div>

        {links.length > 0 ? (
          <div className="mt-4 flex justify-center gap-2">
            {links.map((link) => (
              <a
                key={link.key}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                aria-label={link.label}
                title={link.label}
                className="inline-flex size-9 items-center justify-center rounded-full border border-border transition-transform hover:scale-105"
              >
                <SocialIcon
                  name={link.key}
                  className="size-8"
                  iconClassName="size-4"
                />
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
