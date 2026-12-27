/// <reference types="jest" />

import configuration from "./configuration";

const ORIGINAL_ENV = process.env;

const PROD_SECRETS = {
  JWT_ACCESS_SECRET: "access-secret",
  JWT_REFRESH_SECRET: "refresh-secret",
  OTP_PEPPER: "otp-pepper",
  MINIO_ROOT_PASSWORD: "minio-password",
};

describe("configuration security guards", () => {
  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it("keeps convenient defaults when not running in production", () => {
    process.env = { NODE_ENV: "development" };
    expect(() => configuration()).not.toThrow();
  });

  it("refuses insecure defaults for signing secrets in production", () => {
    process.env = { NODE_ENV: "production" };
    expect(() => configuration()).toThrow(/JWT_ACCESS_SECRET/);
  });

  it("refuses a non-live inquiry mode in production", () => {
    process.env = {
      NODE_ENV: "production",
      ...PROD_SECRETS,
      INQUIRY_MODE: "simulate",
    };
    expect(() => configuration()).toThrow(/INQUIRY_MODE/);
  });

  it("refuses OTP dev mode in production", () => {
    process.env = {
      NODE_ENV: "production",
      ...PROD_SECRETS,
      INQUIRY_MODE: "live",
      OTP_DEV_MODE: "true",
    };
    expect(() => configuration()).toThrow(/OTP_DEV_MODE/);
  });

  it("boots in production when secrets are set and inquiry mode is live", () => {
    process.env = {
      NODE_ENV: "production",
      ...PROD_SECRETS,
      INQUIRY_MODE: "live",
    };
    const config = configuration();
    expect(config.otpDevMode).toBe(false);
    expect(config.inquiry.mode).toBe("live");
  });
});
