import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function StaticPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1 py-10">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
          <header className="mb-8">
            <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
            {subtitle ? (
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {subtitle}
              </p>
            ) : null}
          </header>
          <div className="space-y-6 text-sm leading-8 text-foreground">
            {children}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
