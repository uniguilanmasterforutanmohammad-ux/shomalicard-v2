const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

/**
 * Normalizes Iranian mobile numbers to `09xxxxxxxxx`.
 * Accepts `09120000000`, `+989120000000`, `989120000000`, `00989120000000`.
 */
export function normalizeIranMobile(input: string): string | null {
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

  return /^09\d{9}$/.test(value) ? value : null;
}
