import Link from "next/link";
import {
  Briefcase,
  Car,
  Home,
  Smartphone,
  Sofa,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Carousel } from "@/components/ui/carousel";
import type { CategoryData } from "@/lib/api";
import { fa } from "@/lib/utils";

const icons: Record<string, LucideIcon> = {
  Home,
  Car,
  Wrench,
  Briefcase,
  Smartphone,
  Sofa,
};

function CategoryCard({ category }: { category: CategoryData }) {
  const Icon = (category.icon && icons[category.icon]) || Home;
  return (
    <Link
      href={`/businesses?category=${category.slug}`}
      className="flex h-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card p-3 text-center transition-colors hover:border-brand/50 hover:bg-accent/40 sm:gap-2 sm:p-4"
    >
      <span className="rounded-xl bg-accent p-2 text-accent-foreground sm:p-2.5">
        <Icon className="size-4 sm:size-5" strokeWidth={1.75} />
      </span>
      <span className="text-xs font-medium sm:text-sm">{category.name}</span>
      <span className="text-[11px] text-muted-foreground sm:text-xs">
        {fa(category.count)} کسب‌وکار
      </span>
    </Link>
  );
}

export function CategoryGrid({ categories }: { categories: CategoryData[] }) {
  if (categories.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        هنوز دسته‌بندی‌ای ثبت نشده است.
      </p>
    );
  }

  return (
    <>
      <div className="sm:hidden">
        <Carousel
          slideWidth={0.5}
          showDots={false}
          label="دسته‌بندی‌ها"
        >
          {categories.map((category) => (
            <CategoryCard key={category.slug} category={category} />
          ))}
        </Carousel>
      </div>
      <div className="hidden grid-cols-3 gap-3 sm:grid lg:grid-cols-6">
        {categories.map((category) => (
          <CategoryCard key={category.slug} category={category} />
        ))}
      </div>
    </>
  );
}
