export type PlanCode =
  | "monthly"
  | "quarterly"
  | "semiannual"
  | "yearly"
  | "hourly";

export const PLAN_CODES: PlanCode[] = [
  "monthly",
  "quarterly",
  "semiannual",
  "yearly",
  "hourly",
];

export interface PlanView {
  code: PlanCode;
  label: string;
  months: number;
  durationDays: number;
  discountPercent: number;
  amount: number;
}

export interface DisplayRestrictions {
  /** Hidden field keys on the public business page. */
  business?: string[];
  /** Hidden field keys on the business card page. */
  card?: string[];
  /** Hidden social network keys on the biolink page. */
  biolink?: string[];
}

interface PlanSource {
  price: number;
  discount3Months: number;
  discount6Months: number;
  discount12Months: number;
}

const PLAN_DEFS: Array<{
  code: Exclude<PlanCode, "hourly">;
  label: string;
  months: number;
  discountKey: keyof Pick<
    PlanSource,
    "discount3Months" | "discount6Months" | "discount12Months"
  > | null;
}> = [
  { code: "monthly", label: "یک ماهه", months: 1, discountKey: null },
  {
    code: "quarterly",
    label: "سه ماهه",
    months: 3,
    discountKey: "discount3Months",
  },
  {
    code: "semiannual",
    label: "شش ماهه",
    months: 6,
    discountKey: "discount6Months",
  },
  {
    code: "yearly",
    label: "یک ساله",
    months: 12,
    discountKey: "discount12Months",
  },
];

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function computePlans(pack: PlanSource): PlanView[] {
  return PLAN_DEFS.map((def) => {
    const discountPercent = def.discountKey
      ? clampPercent(pack[def.discountKey])
      : 0;
    const amount = Math.max(
      0,
      Math.round(pack.price * def.months * (1 - discountPercent / 100)),
    );
    return {
      code: def.code,
      label: def.label,
      months: def.months,
      durationDays: def.months * 30,
      discountPercent,
      amount,
    };
  });
}

export function planByCode(
  pack: PlanSource,
  code: PlanCode,
): PlanView | null {
  if (code === "hourly") {
    return null;
  }
  return computePlans(pack).find((plan) => plan.code === code) ?? null;
}

/** Hourly rate derived from the monthly price plus the configured markup. */
export function computeHourlyRate(
  monthlyPrice: number,
  markupPercent: number,
): number {
  const hoursPerMonth = 30 * 24;
  const base = monthlyPrice / hoursPerMonth;
  const withMarkup = base * (1 + clampPercent(markupPercent) / 100);
  return Math.max(0, Math.round(withMarkup));
}

export function normalizeRestrictions(
  value: unknown,
): DisplayRestrictions {
  if (!value || typeof value !== "object") {
    return {};
  }
  const source = value as Record<string, unknown>;
  const pick = (key: string): string[] | undefined => {
    const list = source[key];
    if (!Array.isArray(list)) {
      return undefined;
    }
    return list.filter((item): item is string => typeof item === "string");
  };
  const result: DisplayRestrictions = {};
  const business = pick("business");
  const card = pick("card");
  const biolink = pick("biolink");
  if (business) result.business = business;
  if (card) result.card = card;
  if (biolink) result.biolink = biolink;
  return result;
}

const FIELD_LABELS: Record<string, string> = {
  phone: "شماره تماس",
  phones: "شماره‌های تماس",
  address: "آدرس",
  description: "توضیحات",
  website: "وب‌سایت",
  socialLinks: "شبکه‌های اجتماعی",
  managerName: "نام مدیر",
  logoUrl: "لوگو",
  coverUrl: "تصویر کاور",
  instagram: "اینستاگرام",
  telegram: "تلگرام",
  whatsapp: "واتس‌اپ",
  linkedin: "لینکدین",
  youtube: "یوتیوب",
  aparat: "آپارات",
  eitaa: "ایتا",
  bale: "بله",
};

const VIEW_LABELS: Record<keyof DisplayRestrictions, string> = {
  business: "صفحه کسب‌وکار",
  card: "کارت ویزیت",
  biolink: "بیولینک",
};

/** Turns display restrictions into human-readable Persian limitation lines. */
export function describeRestrictions(
  restrictions: DisplayRestrictions,
): string[] {
  const lines: string[] = [];
  for (const view of ["business", "card", "biolink"] as const) {
    const hidden = restrictions[view] ?? [];
    for (const key of hidden) {
      const label = FIELD_LABELS[key] ?? key;
      lines.push(`${label} در ${VIEW_LABELS[view]} نمایش داده نمی‌شود`);
    }
  }
  return lines;
}
