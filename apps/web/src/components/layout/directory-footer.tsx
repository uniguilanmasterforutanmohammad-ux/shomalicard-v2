import Link from "next/link";
import { Container } from "./container";

export function DirectoryFooter() {
  return (
    <footer className="hidden shrink-0 border-t border-border bg-card/95 backdrop-blur lg:block">
      <Container className="flex h-10 items-center justify-between gap-3 text-[11px] text-muted-foreground">
        <span>© ۱۴۰۴ شمالی‌کارت</span>
        <nav aria-label="پیوندهای فوتر" className="flex items-center gap-3">
          <Link href="/businesses" className="hover:text-foreground">
            کسب‌وکارها
          </Link>
          <Link href="/business-cards" className="hover:text-foreground">
            کارت ویزیت‌ها
          </Link>
        </nav>
      </Container>
    </footer>
  );
}
