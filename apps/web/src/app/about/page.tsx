import type { Metadata } from "next";
import { StaticPage } from "@/components/layout/static-page";

export const metadata: Metadata = {
  title: "درباره ما",
  description:
    "شمالی‌کارت پلتفرم معرفی و مدیریت کسب‌وکار، کارت ویزیت و بیولینک اختصاصی است.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <StaticPage
      title="درباره ما"
      subtitle="شمالی‌کارت؛ پلتفرم معرفی و مدیریت کسب‌وکار در شمال کشور"
    >
      <p>
        شمالی‌کارت با هدف کمک به کسب‌وکارهای کوچک و متوسط برای دیده‌شدن در فضای
        آنلاین ساخته شده است. ما ابزارهایی ساده و مقرون‌به‌صرفه در اختیار
        کسب‌وکارها قرار می‌دهیم تا بتوانند اطلاعات، خدمات و محصولات خود را به
        مخاطبان محلی معرفی کنند.
      </p>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">چه خدماتی ارائه می‌دهیم؟</h2>
        <ul className="list-inside list-disc space-y-2 text-muted-foreground">
          <li>ثبت و مدیریت کسب‌وکار با کارت ویزیت و بیولینک اختصاصی</li>
          <li>فهرست و جست‌وجوی کسب‌وکارها بر اساس شهر و دسته‌بندی</li>
          <li>انتشار پست و تعامل با مخاطبان (پسندیدن، نظر، دنبال‌کردن)</li>
          <li>بسته‌های افزایش بازدید و اشتراک برای رشد بیشتر</li>
          <li>استعلام‌های هویتی، شماره تماس، کارت بانکی و مجوز شغلی</li>
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">ارزش‌های ما</h2>
        <p className="text-muted-foreground">
          شفافیت در قیمت‌گذاری، سادگی در استفاده، حفظ حریم خصوصی کاربران و
          پشتیبانی پاسخ‌گو، پایه‌های کار ما هستند. تلاش می‌کنیم تجربه‌ای مطمئن و
          سریع برای کسب‌وکارها و کاربران فراهم کنیم.
        </p>
      </section>
    </StaticPage>
  );
}
