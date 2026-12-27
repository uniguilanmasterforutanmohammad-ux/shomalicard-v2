"use client";

import Link from "next/link";
import {
  BadgeCheck,
  Globe,
  MapPin,
  Navigation,
  Phone,
  Store,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StarRating } from "@/components/ui/star-rating";
import type { MapBusinessData } from "@/lib/api";
import { businessPath } from "@/lib/seo";
import { cn, fa } from "@/lib/utils";

function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

function uniquePhones(business: MapBusinessData): string[] {
  const raw = [business.phone, ...(business.phones ?? [])];
  const cleaned = raw
    .map((phone) => phone?.trim())
    .filter((phone): phone is string => Boolean(phone));
  return [...new Set(cleaned)];
}

export function BusinessMapDetails({
  business,
  onClose,
  className,
}: {
  business: MapBusinessData;
  onClose?: () => void;
  className?: string;
}) {
  const phones = uniquePhones(business);

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="relative h-32 shrink-0 bg-muted">
        {business.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={business.coverUrl}
            alt={business.name}
            className="size-full object-cover"
          />
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جزئیات"
            className="absolute end-2 top-2 inline-flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground shadow hover:bg-background"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      <div className="p-4">
        <div className="flex items-start gap-3">
          <span className="-mt-9 flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-accent text-accent-foreground">
            {business.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={business.logoUrl}
                alt={business.name}
                className="size-full object-cover"
              />
            ) : (
              <Store className="size-6" strokeWidth={1.6} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold">{business.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {business.isVerified ? (
                <Badge variant="brand">
                  <BadgeCheck className="size-3.5" />
                  تأییدشده
                </Badge>
              ) : null}
              {business.licenseVerifiedAt ? (
                <Badge variant="brand">
                  <BadgeCheck className="size-3.5" />
                  مجوز شغلی
                </Badge>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {business.category ? (
            <span className="rounded-full bg-muted px-2.5 py-1">
              {business.category.name}
            </span>
          ) : null}
          {business.city ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" strokeWidth={1.75} />
              {business.city.name}
            </span>
          ) : null}
        </div>

        {business.reviewCount ? (
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <StarRating value={business.ratingAverage ?? 0} />
            <span>
              {fa((business.ratingAverage ?? 0).toFixed(1))} از ۵ ·{" "}
              {fa(business.reviewCount)} نظر
            </span>
          </div>
        ) : null}

        {business.description ? (
          <p className="mt-3 line-clamp-4 text-sm leading-6 text-muted-foreground">
            {business.description}
          </p>
        ) : null}

        {business.address ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-border px-3 py-2 text-sm">
            <MapPin className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={1.75} />
            <span className="leading-6">{business.address}</span>
          </div>
        ) : null}

        {phones.length > 0 ? (
          <div className="mt-2 flex flex-col gap-2">
            {phones.map((phone) => (
              <a
                key={phone}
                href={`tel:${phone}`}
                className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted"
              >
                <Phone className="size-4 text-brand" strokeWidth={1.75} />
                <span dir="ltr">{phone}</span>
              </a>
            ))}
          </div>
        ) : null}

        {business.website ? (
          <a
            href={business.website}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted"
          >
            <Globe className="size-4 text-brand" strokeWidth={1.75} />
            <span dir="ltr" className="truncate">
              {business.website.replace(/^https?:\/\//, "")}
            </span>
          </a>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={businessPath(business)}>
            <Button size="sm">
              <Store className="size-4" />
              صفحهٔ کسب‌وکار
            </Button>
          </Link>
          <a
            href={directionsUrl(business.latitude, business.longitude)}
            target="_blank"
            rel="noreferrer"
          >
            <Button size="sm" variant="outline">
              <Navigation className="size-4" />
              مسیریابی
            </Button>
          </a>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground" dir="ltr">
          {fa(business.latitude.toFixed(4))}، {fa(business.longitude.toFixed(4))}
        </p>
      </div>
    </div>
  );
}
