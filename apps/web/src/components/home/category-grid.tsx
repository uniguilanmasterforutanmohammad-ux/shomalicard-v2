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
import type { CategoryData } from "@/lib/api";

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
      className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card px-1.5 py-2 text-center transition-colors hover:border-brand/50 hover:bg-accent/40"
    >
      <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="size-4" strokeWidth={1.75} />
      </span>
      <span className="line-clamp-1 w-full text-[11px] font-medium leading-tight">
        {category.name}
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
    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10">
      {categories.map((category) => (
        <CategoryCard key={category.slug} category={category} />
      ))}
    </div>
  );
}
