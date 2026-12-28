import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, Store } from "lucide-react";
import { BackToListButton } from "@/components/business/back-to-list-button";
import { ShareCardBox } from "@/components/business/share-card-box";
import { NeshanRouteLink } from "@/components/map/neshan-route-link";
import { SocialSquareIcon } from "@/components/ui/social-icon";
import { SOCIAL_BOX_TONES, socialLinkList } from "@/lib/social";
import type { BusinessDetailData } from "@/lib/api";
import { serverGet } from "@/lib/server-api";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const business = await serverGet<BusinessDetailData>(
    `/businesses/${slug}?view=biolink`,
  );
  if (!business) {
    return { title: "بیولینک یافت نشد" };
  }
  const code = business.publicCode ?? slug;
  return {
    title: `بیولینک ${business.name}`,
    description:
      business.description ?? `لینک‌های ${business.name} در شمالی‌کارت`,
    alternates: { canonical: `/businesses/${code}/links` },
  };
}

export default async function BusinessLinksPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await serverGet<BusinessDetailData>(
    `/businesses/${slug}?view=biolink`,
  );
  if (!business) {
    notFound();
  }
  const code = business.publicCode ?? slug;
  const links = socialLinkList(business.socialLinks);

  return (
    <main className="min-h-dvh bg-gradient-to-b from-brand/10 to-background px-4 py-6">
      <div className="mx-auto w-full max-w-md text-center">
        <div className="mb-4 flex justify-start">
          <BackToListButton fallback="/businesses" />
        </div>
        <span className="mx-auto flex size-24 items-center justify-center overflow-hidden rounded-3xl border border-border bg-card shadow">
          {business.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.logoUrl}
              alt={business.name}
              width={96}
              height={96}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <Store className="size-9 text-muted-foreground" strokeWidth={1.5} />
          )}
        </span>
        <h1 className="mt-4 text-xl font-bold">{business.name}</h1>
        {business.managerName ? (
          <p className="text-xs text-muted-foreground">
            به مدیریت {business.managerName}
          </p>
        ) : null}
        {business.description ? (
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {business.description}
          </p>
        ) : null}
        <div className="mt-3 flex justify-center">
          <NeshanRouteLink
            latitude={business.latitude}
            longitude={business.longitude}
          />
        </div>

        <div className="mt-6 space-y-2.5 text-start">
          {links.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
              هنوز لینکی ثبت نشده است.
            </p>
          ) : (
            links.map((link) => (
              <a
                key={link.key}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-stretch gap-1.5 overflow-hidden rounded-2xl shadow-sm transition-transform hover:scale-[1.01]"
              >
                <SocialSquareIcon
                  name={link.key}
                  className="size-14 rounded-s-2xl"
                  iconClassName="size-7"
                />
                <span
                  className={cn(
                    "flex flex-1 items-center justify-between rounded-e-2xl border px-4 py-3 text-sm font-medium",
                    SOCIAL_BOX_TONES[link.key],
                  )}
                >
                  {link.label}
                  <ExternalLink className="size-4 opacity-60" />
                </span>
              </a>
            ))
          )}
        </div>
        <ShareCardBox path={`/businesses/${code}/links`} className="mt-6" />
      </div>
    </main>
  );
}
