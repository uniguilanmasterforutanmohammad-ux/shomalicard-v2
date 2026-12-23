import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export function GET() {
  const siteUrl = getSiteUrl();
  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "## صفحات اصلی",
    `- [صفحه اصلی](${siteUrl}/)`,
    `- [کسب‌وکارها](${siteUrl}/businesses)`,
    `- [کارت ویزیت‌ها](${siteUrl}/business-cards)`,
    "",
    "## نقشه سایت",
    `- [Sitemap](${siteUrl}/sitemap.xml)`,
    "",
    "## راهنما",
    "- زبان اصلی سایت فارسی (fa-IR) و جهت راست‌به‌چپ است.",
    "- هر کسب‌وکار فعال صفحه اختصاصی، کارت ویزیت و بیولینک دارد.",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
