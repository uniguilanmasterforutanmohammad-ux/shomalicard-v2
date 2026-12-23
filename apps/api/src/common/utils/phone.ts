const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Canonical Iranian mobile format, e.g. `09123456789`. */
export const IRAN_MOBILE_PATTERN = /^09\d{9}$/;

export const IRAN_MOBILE_MESSAGE =
  "شماره موبایل معتبر نیست (مثال: 09123456789)";

function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

/**
 * Normalizes Iranian mobile numbers to the canonical `09xxxxxxxxx` form.
 * Accepts `09120000000`, `+989120000000`, `989120000000`, `00989120000000`
 * and `9120000000`. Returns `null` when the value is not a valid mobile.
 */
export function normalizeIranMobile(input: unknown): string | null {
  if (typeof input !== "string") {
    return null;
  }

  let value = toLatinDigits(input).trim();
  value = value.replace(/[\s\-().]/g, "");

  if (value.startsWith("+")) {
    value = value.slice(1);
  }

  if (value.startsWith("0098")) {
    value = value.slice(4);
  } else if (value.length === 12 && value.startsWith("98")) {
    value = value.slice(2);
  }

  if (value.length === 10 && value.startsWith("9")) {
    value = `0${value}`;
  }

  return IRAN_MOBILE_PATTERN.test(value) ? value : null;
}
