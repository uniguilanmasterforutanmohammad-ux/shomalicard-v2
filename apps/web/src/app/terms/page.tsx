import type { Metadata } from "next";
import { StaticPage } from "@/components/layout/static-page";

export const metadata: Metadata = {
  title: "قوانین و مقررات",
  description: "قوانین استفاده از خدمات و پلتفرم شمالی‌کارت.",
  alternates: { canonical: "/terms" },
};

const rules = [
  {
    title: "۱) پذیرش قوانین",
    text: "با ثبت‌نام و استفاده از خدمات شمالی‌کارت، شما این قوانین را می‌پذیرید. لطفاً پیش از استفاده آن‌ها را مطالعه کنید.",
  },
  {
    title: "۲) صحت اطلاعات",
    text: "کاربران موظف‌اند اطلاعات صحیح و به‌روز وارد کنند. مسئولیت صحت اطلاعات ثبت‌شده بر عهدهٔ صاحب کسب‌وکار یا کاربر است.",
  },
  {
    title: "۳) محتوای مجاز",
    text: "انتشار محتوای خلاف قوانین کشور، توهین‌آمیز، گمراه‌کننده یا مغایر با عرف ممنوع است و مدیریت سایت حق حذف آن را دارد.",
  },
  {
    title: "۴) حریم خصوصی",
    text: "اطلاعات کاربران تنها برای ارائهٔ خدمات و طبق قوانین جاری نگهداری و استفاده می‌شود و در اختیار اشخاص ثالث قرار نمی‌گیرد.",
  },
  {
    title: "۵) پرداخت و بازگشت وجه",
    text: "خرید بسته‌های افزایش بازدید و اشتراک پس از پرداخت فعال می‌شود. شرایط استرداد در صورت بروز مشکل از طریق پشتیبانی بررسی می‌شود.",
  },
  {
    title: "۶) تغییر قوانین",
    text: "مدیریت سایت می‌تواند این قوانین را در صورت نیاز به‌روزرسانی کند. نسخهٔ جدید از طریق همین صفحه اطلاع‌رسانی می‌شود.",
  },
];

export default function TermsPage() {
  return (
    <StaticPage
      title="قوانین و مقررات"
      subtitle="شرایط استفاده از خدمات شمالی‌کارت"
    >
      {rules.map((rule) => (
        <section key={rule.title} className="space-y-2">
          <h2 className="text-base font-semibold">{rule.title}</h2>
          <p className="text-muted-foreground">{rule.text}</p>
        </section>
      ))}
    </StaticPage>
  );
}
