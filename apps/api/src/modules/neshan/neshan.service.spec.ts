/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class HttpException extends Error {}
  class BadRequestException extends HttpException {}
  class Logger {
    error(): void {}
    warn(): void {}
    log(): void {}
  }
  return {
    BadRequestException,
    Injectable: () => () => undefined,
    Logger,
  };
});

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigService {},
}));

import type { ConfigService } from "@nestjs/config";
import { NeshanService } from "./neshan.service";

function createService(): NeshanService {
  const values: Record<string, unknown> = {
    "neshan.apiKey": "test-key",
    "neshan.baseUrl": "https://api.neshan.test",
    "neshan.timeoutMs": 5000,
  };
  const config = {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
  return new NeshanService(config);
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("NeshanService", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("maps Neshan geocoding x/y to lng/lat", async () => {
    global.fetch = jest.fn().mockResolvedValue(
      jsonResponse({
        status: "OK",
        location: { x: 50.87362, y: 36.816807 },
      }),
    );

    const result = await createService().geocode("تنکابن");

    expect(result).toEqual({ lat: 36.816807, lng: 50.87362 });
    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain("/v6/geocoding?address=");
  });

  it("returns null when Neshan finds no match", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse({ status: "NO_RESULT" }));

    await expect(createService().geocode("zzzzqqqq")).resolves.toBeNull();
  });

  it("caches repeated lookups so Neshan is called once", async () => {
    global.fetch = jest.fn().mockResolvedValue(
      jsonResponse({
        status: "OK",
        location: { x: 49.807472, y: 37.262058 },
      }),
    );
    const service = createService();

    await service.geocode("رشت");
    await service.geocode(" رشت ");

    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
