import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, MessageSquare, Phone } from "lucide-react";
import { StaticPage } from "@/components/layout/static-page";

export const metadata: Metadata = {
  title: "تماس با ما",
  description: "راه‌های ارتباط با پشتیبانی و تیم شمالی‌کارت.",
  alternates: { canonical: "/contact" },
};

const channels = [
  {
    icon: MessageSquare,
    title: "پشتیبانی آنلاین",
    text: "از طریق تیکت‌های پشتیبانی در پنل کاربری پاسخ‌گوی شما هستیم.",
    href: "/dashboard/support",
    linkLabel: "ارسال تیکت پشتیبانی",
  },
  {
    icon: Mail,
    title: "ایمیل",
    text: "برای مکاتبات اداری و پیشنهادها از ایمیل استفاده کنید.",
    href: "mailto:info@shomalicard.ir",
    linkLabel: "info@shomalicard.ir",
  },
];

export default function ContactPage() {
  return (
    <StaticPage
      title="تماس با ما"
      subtitle="سؤالی دارید یا به کمک نیاز دارید؟ ما اینجاییم."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {channels.map((channel) => {
          const Icon = channel.icon;
          return (
            <div
              key={channel.title}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              <h2 className="mt-3 font-semibold">{channel.title}</h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                {channel.text}
              </p>
              <Link
                href={channel.href}
                className="mt-3 inline-block text-xs font-medium text-brand hover:underline"
              >
                {channel.linkLabel}
              </Link>
            </div>
          );
        })}
      </div>
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <MapPin className="size-5" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-semibold">نشانی</h2>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              استان مازندران — از طریق پنل پشتیبانی و ایمیل در دسترس هستیم.
            </p>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Phone className="size-4" />
        ساعات پاسخ‌گویی پشتیبانی: روزهای کاری، ۹ تا ۱۸
      </div>
    </StaticPage>
  );
}
