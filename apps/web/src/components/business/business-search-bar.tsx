"use client";

import type { FormEvent } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { CategoryData, CityData } from "@/lib/api";

export interface BusinessSearchBarProps {
  cities: CityData[];
  categories: CategoryData[];
  search?: string;
  city?: string;
  category?: string;
  onSearchChange?: (value: string) => void;
  onCityChange?: (value: string) => void;
  onCategoryChange?: (value: string) => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  action?: string;
  pending?: boolean;
}

export function BusinessSearchBar({
  cities,
  categories,
  search = "",
  city = "",
  category = "",
  onSearchChange,
  onCityChange,
  onCategoryChange,
  onSubmit,
  action,
  pending = false,
}: BusinessSearchBarProps) {
  const controlled = Boolean(
    onSearchChange || onCityChange || onCategoryChange || onSubmit,
  );

  return (
    <form
      action={action}
      method={action ? "get" : undefined}
      onSubmit={onSubmit}
      className="flex w-full shrink-0 flex-col gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm sm:flex-row sm:items-center sm:gap-2"
    >
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.75}
        />
        <Input
          name="search"
          value={controlled ? search : undefined}
          defaultValue={controlled ? undefined : search}
          onChange={
            onSearchChange
              ? (event) => onSearchChange(event.target.value)
              : undefined
          }
          placeholder="نام کسب‌وکار یا نام و نام خانوادگی"
          aria-label="جست‌وجوی کسب‌وکار"
          className="bg-muted/50 ps-10 pe-3 focus-visible:bg-background"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center sm:gap-2">
        <Select
          name="city"
          aria-label="شهر"
          value={controlled ? city : undefined}
          defaultValue={controlled ? undefined : city}
          onChange={
            onCityChange
              ? (event) => onCityChange(event.target.value)
              : undefined
          }
          className="sm:w-28 lg:w-32"
        >
          <option value="">همه شهرها</option>
          {cities.map((item) => (
            <option key={item.id} value={item.slug}>
              {item.name}
            </option>
          ))}
        </Select>
        <Select
          name="category"
          aria-label="دسته‌بندی"
          value={controlled ? category : undefined}
          defaultValue={controlled ? undefined : category}
          onChange={
            onCategoryChange
              ? (event) => onCategoryChange(event.target.value)
              : undefined
          }
          className="sm:w-32 lg:w-36"
        >
          <option value="">همه دسته‌ها</option>
          {categories.map((item) => (
            <option key={item.id} value={item.slug}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" size="md" className="h-11 sm:px-5" loading={pending}>
        جست‌وجو
      </Button>
    </form>
  );
}
