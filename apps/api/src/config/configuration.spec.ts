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
      APP_ORIGIN: "https://shomalicard.ir",
    };
    expect(() => configuration()).toThrow(/INQUIRY_MODE/);
  });

  it("refuses OTP dev mode in production", () => {
    process.env = {
      NODE_ENV: "production",
      ...PROD_SECRETS,
      INQUIRY_MODE: "live",
      OTP_DEV_MODE: "true",
      APP_ORIGIN: "https://shomalicard.ir",
    };
    expect(() => configuration()).toThrow(/OTP_DEV_MODE/);
  });

  it("boots in production when secrets are set and inquiry mode is live", () => {
    process.env = {
      NODE_ENV: "production",
      ...PROD_SECRETS,
      INQUIRY_MODE: "live",
      APP_ORIGIN: "https://shomalicard.ir,https://www.shomalicard.ir",
    };
    const config = configuration();
    expect(config.otpDevMode).toBe(false);
    expect(config.inquiry.mode).toBe("live");
    expect(config.passkey.rpId).toBe("shomalicard.ir");
    expect(config.passkey.origins).toEqual([
      "https://shomalicard.ir",
      "https://www.shomalicard.ir",
    ]);
  });

  it("refuses non-HTTPS passkey origins in production", () => {
    process.env = {
      NODE_ENV: "production",
      ...PROD_SECRETS,
      INQUIRY_MODE: "live",
      APP_ORIGIN: "http://shomalicard.ir",
    };
    expect(() => configuration()).toThrow(/PASSKEY_ORIGINS must use https/);
  });

  it("refuses a passkey RP ID that does not cover the configured origin", () => {
    process.env = {
      NODE_ENV: "production",
      ...PROD_SECRETS,
      INQUIRY_MODE: "live",
      APP_ORIGIN: "https://shomalicard.ir",
      PASSKEY_RP_ID: "example.com",
    };
    expect(() => configuration()).toThrow(/PASSKEY_RP_ID/);
  });

  it("defaults the passkey SMS mode to otp and accepts webotp", () => {
    process.env = { NODE_ENV: "development" };
    expect(configuration().passkey.smsMode).toBe("otp");

    process.env = { NODE_ENV: "development", PASSKEY_SMS_MODE: "webotp" };
    expect(configuration().passkey.smsMode).toBe("webotp");
  });

  it("refuses an unknown passkey SMS mode", () => {
    process.env = { NODE_ENV: "development", PASSKEY_SMS_MODE: "carrier-pigeon" };
    expect(() => configuration()).toThrow(/PASSKEY_SMS_MODE/);
  });
});
