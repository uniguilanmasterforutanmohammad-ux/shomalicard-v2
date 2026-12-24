import {
  Baby,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Cake,
  Camera,
  Car,
  Coffee,
  Cpu,
  Dumbbell,
  Factory,
  Flower2,
  Gamepad2,
  Gem,
  Gift,
  GraduationCap,
  Hammer,
  Headphones,
  HeartPulse,
  Home,
  Hotel,
  Landmark,
  Laptop,
  Leaf,
  MapPin,
  Megaphone,
  Music,
  Package,
  Paintbrush,
  PartyPopper,
  PawPrint,
  Pill,
  Pizza,
  Plane,
  Scale,
  Scissors,
  Shapes,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sofa,
  Sparkles,
  Stethoscope,
  Store,
  Tag,
  Ticket,
  Tractor,
  Truck,
  UtensilsCrossed,
  Watch,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Home,
  Car,
  Wrench,
  Briefcase,
  Smartphone,
  Sofa,
  UtensilsCrossed,
  Scissors,
  Stethoscope,
  GraduationCap,
  Store,
  ShoppingBag,
  Shirt,
  Dumbbell,
  Plane,
  PawPrint,
  Baby,
  Gem,
  Hammer,
  Paintbrush,
  Truck,
  BookOpen,
  Music,
  Camera,
  Gamepad2,
  HeartPulse,
  Pill,
  Coffee,
  Pizza,
  Cake,
  Flower2,
  Leaf,
  Tractor,
  Factory,
  Landmark,
  Scale,
  Megaphone,
  Ticket,
  Gift,
  Package,
  Cpu,
  Laptop,
  Headphones,
  Watch,
  Bike,
  Bus,
  Hotel,
  MapPin,
  PartyPopper,
  Sparkles,
  Tag,
  Shapes,
  Building2,
};

export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

const SLUG_ICONS: Record<string, LucideIcon> = {
  "real-estate": Home,
  "املاک": Home,
  vehicles: Car,
  "خودرو": Car,
  services: Wrench,
  "خدمات": Wrench,
  jobs: Briefcase,
  "استخدام": Briefcase,
  digital: Smartphone,
  "کالای-دیجیتال": Smartphone,
  home: Sofa,
  "خانه": Sofa,
  restaurant: UtensilsCrossed,
  "رستوران": UtensilsCrossed,
  food: UtensilsCrossed,
  beauty: Scissors,
  "آرایش": Scissors,
  health: Stethoscope,
  "پزشکی": Stethoscope,
  education: GraduationCap,
  "آموزش": GraduationCap,
  store: Store,
  shop: Store,
  "فروشگاه": Store,
  fashion: Shirt,
  clothing: Shirt,
  travel: Plane,
  tourism: Plane,
  sport: Dumbbell,
  pets: PawPrint,
  kids: Baby,
  jewelry: Gem,
  construction: Hammer,
  art: Paintbrush,
  transport: Truck,
  books: BookOpen,
  music: Music,
  photography: Camera,
  games: Gamepad2,
  medical: HeartPulse,
  pharmacy: Pill,
  cafe: Coffee,
  gift: Gift,
};

function normalizeIconName(value: string): string {
  return value.trim().replace(/[\s_-]+(.)?/g, (_, char: string) =>
    char ? char.toUpperCase() : "",
  );
}

export function categoryIconFor(category: {
  slug: string;
  icon?: string | null;
}): LucideIcon {
  const raw = category.icon?.trim();
  if (raw) {
    const direct = CATEGORY_ICONS[raw] ?? CATEGORY_ICONS[normalizeIconName(raw)];
    if (direct) {
      return direct;
    }
  }

  const slug = category.slug.toLowerCase();
  if (SLUG_ICONS[slug]) {
    return SLUG_ICONS[slug];
  }
  for (const [keyword, icon] of Object.entries(SLUG_ICONS)) {
    if (slug.includes(keyword)) {
      return icon;
    }
  }
  return Shapes;
}
