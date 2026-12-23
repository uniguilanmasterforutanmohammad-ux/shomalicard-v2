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
    `- [فید کسب‌وکارها](${siteUrl}/feed)`,
    `- [کسب‌وکارها](${siteUrl}/businesses)`,
    `- [کارت ویزیت‌ها](${siteUrl}/business-cards)`,
    "",
    "## پست‌های کسب‌وکار",
    `- هر پست یک صفحهٔ اختصاصی در قالب ${siteUrl}/posts/{id} دارد.`,
    `- فهرست آخرین پست‌ها در [فید](${siteUrl}/feed) و در صفحهٔ هر کسب‌وکار نمایش داده می‌شود.`,
    "- پست‌ها از نوع `SocialMediaPosting` با دادهٔ ساخت‌یافته (نویسنده، تصاویر، تاریخ انتشار و شمارندهٔ تعامل) هستند.",
    "",
    "## نقشه سایت",
    `- [Sitemap](${siteUrl}/sitemap.xml)`,
    "",
    "## راهنما",
    "- زبان اصلی سایت فارسی (fa-IR) و جهت راست‌به‌چپ است.",
    "- هر کسب‌وکار فعال صفحه اختصاصی، کارت ویزیت و بیولینک دارد و با دادهٔ ساخت‌یافتهٔ `LocalBusiness` ارائه می‌شود.",
    "- صفحات فهرست و فید از `ItemList` و `BreadcrumbList` استفاده می‌کنند.",
    "- صفحات پنل کاربری، پنل کسب‌وکار و پنل مدیریت برای خزنده‌ها بسته هستند.",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
