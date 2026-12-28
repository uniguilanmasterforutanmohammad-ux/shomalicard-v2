import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft, CheckCircle2, Sparkles, Store, Users } from "lucide-react";
import { CategoryGrid } from "@/components/home/category-grid";
import { HomeBusinessSection } from "@/components/home/home-business-section";
import { BusinessSearchBar } from "@/components/business/business-search-bar";
import { Container } from "@/components/layout/container";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import type {
  CategoryData,
  CityData,
  HomeSectionData,
} from "@/lib/api";
import { serverGetPublic } from "@/lib/server-api";
import { getSiteUrl } from "@/lib/site";
import { jsonLdScript } from "@/lib/json-ld";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const highlights = [
  { icon: Sparkles, title: "ثبت سریع", text: "در چند دقیقه کسب‌وکار خود را ثبت کنید." },
  { icon: Store, title: "پنل کسب‌وکار", text: "مدیریت کارت ویزیت و بیولینک." },
  { icon: Users, title: "شبکه حرفه‌ای", text: "ارتباط مستقیم با فروشندگان و کارفرمایان." },
];

export default async function HomePage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const [categories, cities, homeSections] = await Promise.all([
    serverGetPublic<CategoryData[]>("/categories"),
    serverGetPublic<CityData[]>("/cities"),
    serverGetPublic<HomeSectionData[]>("/home-sections"),
  ]);

  const sections = (homeSections ?? []).filter(
    (section) => section.items.length > 0 || section.key === "latest",
  );
  const siteUrl = getSiteUrl();
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "شمالی‌کارت",
    url: `${siteUrl}/`,
    inLanguage: "fa-IR",
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/businesses?search={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: jsonLdScript(websiteJsonLd) }}
        />
        <section className="flex min-h-[calc(100dvh-4rem)] flex-col justify-center border-b border-border bg-gradient-to-b from-accent/50 to-background">
          <Container className="flex w-full flex-col justify-center py-6 sm:py-10 lg:py-12">
            <div className="mx-auto w-full max-w-3xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
                <Sparkles className="size-3.5 text-brand" strokeWidth={1.75} />
                پلتفرم آگهی و تبلیغ کسب‌وکار
              </span>
              <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:mt-4 sm:text-4xl lg:text-5xl">
                تمام شهر <span className="text-brand">همینجاست</span>
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground sm:mt-4 sm:text-base">
                بانک مشاغل شهر های خرم آباد تنکابن شیرود رامسر
              </p>
              <div className="mx-auto mt-5 max-w-2xl sm:mt-6">
                <BusinessSearchBar
                  action="/business-cards"
                  cities={cities ?? []}
                  categories={categories ?? []}
                />
              </div>
            </div>
            <div className="mx-auto mt-6 w-full max-w-5xl sm:mt-8">
              <CategoryGrid categories={categories ?? []} />
            </div>
          </Container>
        </section>

        <div className="pt-10 sm:pt-14">
          {sections.map((section) => (
            <HomeBusinessSection key={section.key} section={section} />
          ))}

          <Container className="pb-10 sm:pb-14">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h3 className="text-lg font-bold">چرا شمالی‌کارت؟</h3>
              <ul className="mt-4 grid gap-4 sm:grid-cols-3">
                {highlights.map((item) => (
                  <li key={item.title} className="flex gap-3">
                    <span className="mt-0.5 rounded-lg bg-accent p-2 text-accent-foreground">
                      <item.icon className="size-4" strokeWidth={1.75} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="text-xs leading-6 text-muted-foreground">
                        {item.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Container>

          <Container className="pb-14">
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:p-8">
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">
                  کسب‌وکار خود را به کاربران معرفی کنید
                </h2>
                <p className="mt-1 text-sm opacity-90">
                  ثبت کسب‌وکار رایگان است و در چند دقیقه انجام می‌شود.
                </p>
              </div>
              <Link href="/login">
                <Button
                  variant="secondary"
                  className="bg-background text-foreground hover:bg-background/90"
                >
                  شروع کنید
                  <ArrowLeft className="size-4" strokeWidth={1.75} />
                </Button>
              </Link>
            </div>
          </Container>

          <Container className="pb-14">
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                "ثبت کسب‌وکار در چند دقیقه",
                "پنل مدیریت اختصاصی کسب‌وکار",
                "پشتیبانی فارسی و امنیت داده",
              ].map((text) => (
                <div
                  key={text}
                  className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
                >
                  <CheckCircle2 className="size-4 text-success" strokeWidth={1.75} />
                  {text}
                </div>
              ))}
            </div>
          </Container>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
