const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const NATIONAL_ID_PATTERN = /^\d{10}$/;
export const NATIONAL_ID_MESSAGE = "کد ملی باید ۱۰ رقم و معتبر باشد";

/** Converts Persian/Arabic digits, strips separators and validates the checksum. */
export function normalizeNationalId(input: unknown): string | null {
  if (typeof input !== "string") {
    return null;
  }
  const value = input
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[\s-]/g, "")
    .trim();

  if (!NATIONAL_ID_PATTERN.test(value)) {
    return null;
  }
  if (/^(\d)\1{9}$/.test(value)) {
    return null;
  }

  const digits = value.split("").map(Number);
  const sum = digits
    .slice(0, 9)
    .reduce((total, digit, index) => total + digit * (10 - index), 0);
  const remainder = sum % 11;
  const check = remainder < 2 ? remainder : 11 - remainder;
  return check === digits[9] ? value : null;
}
