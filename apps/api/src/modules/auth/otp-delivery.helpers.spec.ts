/// <reference types="jest" />

import {
  buildMelipayamakOtpPayload,
  extractOtpCode,
} from "./otp-delivery.helpers";

describe("buildMelipayamakOtpPayload", () => {
  it("includes the numeric OTP record id as `with`", () => {
    expect(buildMelipayamakOtpPayload("09123456789", "5824")).toEqual({
      to: "09123456789",
      with: 5824,
    });
  });

  it("omits `with` when no OTP record id is configured", () => {
    expect(buildMelipayamakOtpPayload("09123456789", "  ")).toEqual({
      to: "09123456789",
    });
  });
});

describe("extractOtpCode", () => {
  it("reads a five-digit code from the provider response", () => {
    expect(extractOtpCode({ code: "12345", status: "" })).toBe("12345");
  });

  it("returns null when the provider reports an error without a code", () => {
    expect(extractOtpCode({ code: "", status: "خطا در ارسال" })).toBeNull();
  });
});
