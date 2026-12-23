import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { StaticPage } from "@/components/layout/static-page";

export const metadata: Metadata = {
  title: "تعرفه خدمات",
  description: "تعرفهٔ ثبت کسب‌وکار، بسته‌های افزایش بازدید، اشتراک و استعلام‌ها.",
  alternates: { canonical: "/pricing" },
};

const plans = [
  {
    title: "ثبت کسب‌وکار",
    price: "رایگان",
    features: [
      "ساخت کارت ویزیت و بیولینک اختصاصی",
      "نمایش در فهرست کسب‌وکارها",
      "مدیریت اطلاعات و تصاویر",
    ],
    href: "/business/new",
    action: "ساخت کسب‌وکار",
  },
  {
    title: "افزایش بازدید",
    price: "بر اساس بسته",
    features: [
      "نمایش در صدر لیست‌ها (نردبان)",
      "بسته‌های هدفمند بر اساس شهر و دسته‌بندی",
      "مدت‌های متنوع و قابل تمدید",
    ],
    href: "/business",
    action: "مشاهده بسته‌ها در پنل",
  },
  {
    title: "اشتراک کسب‌وکار",
    price: "ماهانه تا سالانه",
    features: [
      "امکانات نمایشی بیشتر",
      "انتشار پست و تعامل با مخاطبان",
      "پشتیبانی از رشد کسب‌وکار",
    ],
    href: "/business",
    action: "مدیریت اشتراک",
  },
  {
    title: "استعلام‌ها",
    price: "به ازای هر استعلام",
    features: [
      "استعلام هویتی و شاهکار",
      "استعلام شماره تماس و کارت بانکی",
      "استعلام اعتبار مجوز شغلی",
      "پرداخت با کیف پول یا درگاه بانکی",
    ],
    href: "/dashboard/inquiries",
    action: "استعلامی‌های من",
  },
];

export default function PricingPage() {
  return (
    <StaticPage
      title="تعرفه خدمات"
      subtitle="شفاف، ساده و متناسب با اندازهٔ کسب‌وکار شما"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {plans.map((plan) => (
          <div
            key={plan.title}
            className="flex flex-col rounded-2xl border border-border bg-card p-5"
          >
            <h2 className="text-base font-semibold">{plan.title}</h2>
            <p className="mt-1 text-lg font-bold text-brand">{plan.price}</p>
            <ul className="mt-4 flex-1 space-y-2 text-xs text-muted-foreground">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Link
              href={plan.href}
              className="mt-4 inline-block rounded-xl bg-brand px-4 py-2 text-center text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-90"
            >
              {plan.action}
            </Link>
          </div>
        ))}
      </div>
      <p className="text-xs leading-6 text-muted-foreground">
        مبالغ دقیق هر بسته در پنل کسب‌وکار و پیش از پرداخت نمایش داده می‌شود. برای
        هرگونه پرسش دربارهٔ تعرفه‌ها از طریق{" "}
        <Link href="/contact" className="text-brand hover:underline">
          تماس با ما
        </Link>{" "}
        در ارتباط باشید.
      </p>
    </StaticPage>
  );
}
