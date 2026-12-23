export function extractOtpCode(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const record = payload as Record<string, unknown>;
  for (const key of ["code", "Code", "otp", "OTP"]) {
    const value = record[key];
    if (typeof value === "number") {
      return String(value);
    }
    if (typeof value === "string" && /^\d{5}$/.test(value.trim())) {
      return value.trim();
    }
  }
  return null;
}

export function buildMelipayamakOtpPayload(
  phone: string,
  withId: string,
): Record<string, unknown> {
  const payload: Record<string, unknown> = { to: phone };
  const trimmed = withId.trim();
  if (trimmed) {
    payload.with = /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
  }
  return payload;
}
