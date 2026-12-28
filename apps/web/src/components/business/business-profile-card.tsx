import Link from "next/link";
import {
  BadgeCheck,
  CreditCard,
  Link2,
  MapPin,
  Phone,
  Store,
} from "lucide-react";
import { BoostIcon } from "./boost-icon";
import { NeshanRouteLink } from "@/components/map/neshan-route-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SocialIcon } from "@/components/ui/social-icon";
import { StarRating } from "@/components/ui/star-rating";
import { socialLinkList } from "@/lib/social";
import type { BusinessDetailData } from "@/lib/api";
import { fa } from "@/lib/utils";

export function BusinessProfileCard({
  business,
  titleAs: Title = "h2",
  showProfileLink = true,
}: {
  business: BusinessDetailData;
  titleAs?: "h1" | "h2";
  showProfileLink?: boolean;
}) {
  const links = socialLinkList(business.socialLinks);
  const code = business.publicCode ?? business.slug;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative h-36 bg-muted sm:h-48">
        {business.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={business.coverUrl}
            alt={business.name}
            width={800}
            height={192}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : null}
      </div>
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <span className="-mt-12 flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-accent text-accent-foreground sm:size-20">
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
              <Store className="size-7" strokeWidth={1.6} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Title className="text-lg font-bold sm:text-xl">
                {business.name}
              </Title>
              {business.isVerified ? (
                <Badge variant="brand">تأییدشده</Badge>
              ) : null}
              {business.licenseVerifiedAt ? (
                <Badge variant="brand">
                  <BadgeCheck className="size-3.5" />
                  مجوز شغلی تأییدشده
                </Badge>
              ) : null}
              {business.boost ? (
                <Badge variant="success">
                  <BoostIcon
                    slug={business.boost.slug}
                    className="size-3.5"
                  />
                  {business.boost.label}
                </Badge>
              ) : null}
            </div>
            {business.managerName ? (
              <p className="mt-1 text-sm text-muted-foreground">
                به مدیریت {business.managerName}
              </p>
            ) : null}
            {business.reviewCount ? (
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <StarRating value={business.ratingAverage ?? 0} />
                <span>
                  {fa((business.ratingAverage ?? 0).toFixed(1))} از ۵ ·{" "}
                  {fa(business.reviewCount)} نظر
                </span>
              </div>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {business.category ? (
                <span className="rounded-full bg-muted px-2.5 py-1">
                  {business.category.name}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" strokeWidth={1.75} />
                {business.city?.name || "بدون شهر"}
              </span>
            </div>
          </div>
        </div>

        {business.description ? (
          <p className="mt-5 text-sm leading-7 text-muted-foreground">
            {business.description}
          </p>
        ) : null}

        <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          {business.phone ? (
            <a
              href={`tel:${business.phone}`}
              className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 hover:bg-muted"
            >
              <Phone className="size-4 text-brand" strokeWidth={1.75} />
              <span dir="ltr">{business.phone}</span>
            </a>
          ) : null}
          {business.address ? (
            <div className="flex items-start gap-2 rounded-xl border border-border px-3 py-2">
              <MapPin className="mt-0.5 size-4 text-brand" strokeWidth={1.75} />
              <span>{business.address}</span>
            </div>
          ) : null}
        </div>

        {links.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {links.map((link) => (
              <a
                key={link.key}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1.5 text-xs hover:bg-muted"
              >
                <SocialIcon
                  name={link.key}
                  className="size-5"
                  iconClassName="size-3"
                />
                {link.label}
              </a>
            ))}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <NeshanRouteLink
            latitude={business.latitude}
            longitude={business.longitude}
          />
          {showProfileLink ? (
            <Link href={`/businesses/${code}`}>
              <Button size="sm" variant="outline">
                <Store className="size-4" />
                صفحه کسب‌وکار
              </Button>
            </Link>
          ) : null}
          <Link href={`/businesses/${code}/card`}>
            <Button size="sm" variant="outline">
              <CreditCard className="size-4" />
              کارت ویزیت
            </Button>
          </Link>
          <Link href={`/businesses/${code}/links`}>
            <Button size="sm" variant="outline">
              <Link2 className="size-4" />
              بیولینک
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
