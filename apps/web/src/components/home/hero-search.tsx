import { BusinessSearchBar } from "../business/business-search-bar";
import type { CategoryData, CityData } from "@/lib/api";

export function HeroSearch({
  cities = [],
  categories = [],
}: {
  cities?: CityData[];
  categories?: CategoryData[];
}) {
  return (
    <BusinessSearchBar
      action="/business-cards"
      cities={cities}
      categories={categories}
    />
  );
}
