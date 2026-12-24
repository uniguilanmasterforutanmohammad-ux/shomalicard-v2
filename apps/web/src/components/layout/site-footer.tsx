import Link from "next/link";
import { Briefcase } from "lucide-react";
import { Container } from "./container";

const columns = [
  {
    title: "پلتفرم",
    links: [
      { href: "/businesses", label: "کسب‌وکارها" },
      { href: "/business-cards", label: "کارت ویزیت‌ها" },
      { href: "/login", label: "ورود / ثبت‌نام" },
    ],
  },
  {
    title: "پنل‌ها",
    links: [
      { href: "/dashboard", label: "پنل کاربری" },
      { href: "/business", label: "پنل کسب‌وکار" },
      { href: "/admin", label: "پنل ادمین" },
    ],
  },
  {
    title: "اطلاعات",
    links: [
      { href: "/about", label: "درباره ما" },
      { href: "/contact", label: "تماس با ما" },
      { href: "/terms", label: "قوانین" },
      { href: "/pricing", label: "تعرفه خدمات" },
    ],
  },
];

export function SiteFooter() {
  return (
    <>
      <div
        aria-hidden="true"
        className="h-[calc(4.5rem+env(safe-area-inset-bottom))] lg:hidden"
      />
      <footer className="mt-16 hidden border-t border-border bg-card lg:block">
      <Container className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="flex items-center gap-2 font-bold">
            <span className="rounded-lg bg-primary p-1.5 text-primary-foreground">
              <Briefcase className="size-4" strokeWidth={2} />
            </span>
            شمالی‌کارت
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-7 text-muted-foreground">
            پلتفرم معرفی و مدیریت کسب‌وکار؛ کارت ویزیت و بیولینک اختصاصی برای
            رشد کسب‌وکارتان در یک‌جا.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="text-sm font-semibold">{column.title}</h3>
            <ul className="mt-3 space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        © ۱۴۰۴ شمالی‌کارت — تمامی حقوق محفوظ است.
      </div>
      </footer>
    </>
  );
}
