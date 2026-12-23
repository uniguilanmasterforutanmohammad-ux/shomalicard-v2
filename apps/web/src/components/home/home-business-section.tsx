import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Carousel } from "@/components/ui/carousel";
import { SectionHeading } from "@/components/ui/section-heading";
import { Container } from "@/components/layout/container";
import type { HomeSectionData } from "@/lib/api";
import { BusinessCard } from "./business-card";

export function HomeBusinessSection({ section }: { section: HomeSectionData }) {
  const exclusive =
    section.key === "exclusive" && section.city && section.category;
  const subtitle = exclusive
    ? [section.subtitle, `امروز: ${section.city?.name} · ${section.category?.name}`]
        .filter(Boolean)
        .join(" · ")
    : (section.subtitle ?? undefined);
  const actionHref = exclusive
    ? `/businesses?city=${encodeURIComponent(section.city?.slug ?? "")}&category=${encodeURIComponent(section.category?.slug ?? "")}`
    : section.key === "latest"
      ? "/businesses?sort=newest"
      : "/businesses";
  const items = section.items.filter((business) => !business.houseAd);

  return (
    <Container className="pb-10 sm:pb-14">
      <SectionHeading
        title={section.title}
        subtitle={subtitle}
        actionHref={actionHref}
        actionLabel={exclusive ? "مشاهده همه" : "همه کسب‌وکارها"}
      />
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">
            هنوز کسب‌وکاری در این کادر ثبت نشده است.
          </p>
          {section.key === "latest" ? (
            <Link href="/login" className="mt-3 inline-block">
              <Button size="sm">اولین کسب‌وکار را ثبت کنید</Button>
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <div className="sm:hidden">
            <Carousel
              slideWidth={0.86}
              showDots={items.length > 1}
              label={section.title}
            >
              {items.map((business) => (
                <BusinessCard
                  key={business.publicCode ?? business.slug}
                  business={business}
                />
              ))}
            </Carousel>
          </div>
          <div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
            {items.map((business) => (
              <BusinessCard
                key={business.publicCode ?? business.slug}
                business={business}
              />
            ))}
          </div>
        </>
      )}
    </Container>
  );
}
