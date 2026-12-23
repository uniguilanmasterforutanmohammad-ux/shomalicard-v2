/// <reference types="jest" />

jest.mock("@nestjs/common", () => {
  class HttpException extends Error {}
  class BadRequestException extends HttpException {}
  class ServiceUnavailableException extends HttpException {}
  class Logger {
    error(): void {}
    warn(): void {}
    log(): void {}
  }
  return {
    BadRequestException,
    Injectable: () => () => undefined,
    Logger,
    ServiceUnavailableException,
  };
});

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigService {},
}));

import type { ConfigService } from "@nestjs/config";
import { ChabokanAiService } from "./chabokan-ai.service";

function createService(): ChabokanAiService {
  const config = {
    getOrThrow: () => ({
      enabled: true,
      apiKey: "test-key",
      baseUrl: "https://ai.example.test/v1",
      defaultModel: "deepseek/test-model",
      timeoutMs: 5000,
    }),
  } as unknown as ConfigService;
  return new ChabokanAiService(config);
}

function jsonResponse(
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("ChabokanAiService", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("parses Chabokan's reported cost and token details", async () => {
    global.fetch = jest.fn().mockResolvedValue(
      jsonResponse({
        choices: [{ message: { content: "<section>ok</section>" } }],
        usage: {
          prompt_tokens: 515,
          completion_tokens: 2218,
          total_tokens: 2733,
          cost: 0.00095,
          prompt_tokens_details: { cached_tokens: 12 },
          completion_tokens_details: { reasoning_tokens: 40 },
        },
      }),
    );

    const result = await createService().chatCompletion({
      model: "deepseek/test-model",
      messages: [{ role: "user", content: "hi" }],
      reasoningEffort: "none",
    });

    expect(result.usage).toEqual({
      promptTokens: 515,
      completionTokens: 2218,
      totalTokens: 2733,
      reasoningTokens: 40,
      cachedTokens: 12,
      costUsd: 0.00095,
    });
  });

  it("falls back to the x-chabokan-cost-usd header when usage.cost is missing", async () => {
    global.fetch = jest.fn().mockResolvedValue(
      jsonResponse(
        {
          choices: [{ message: { content: "ok" } }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        },
        { "x-chabokan-cost-usd": "0.0000200000" },
      ),
    );

    const result = await createService().chatCompletion({
      model: "deepseek/test-model",
      messages: [{ role: "user", content: "hi" }],
    });

    expect(result.usage?.costUsd).toBe(0.00002);
  });

  it("keeps the header cost even when the response has no usage object", async () => {
    global.fetch = jest.fn().mockResolvedValue(
      jsonResponse(
        { choices: [{ message: { content: "ok" } }] },
        { "x-chabokan-cost-usd": "0.0000200000" },
      ),
    );

    const result = await createService().chatCompletion({
      model: "deepseek/test-model",
      messages: [{ role: "user", content: "hi" }],
    });

    expect(result.usage).toEqual({ costUsd: 0.00002 });
  });

  it("sends the reasoning effort using Chabokan's supported parameter", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      jsonResponse({
        choices: [{ message: { content: "ok" } }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      }),
    );
    global.fetch = fetchMock;

    await createService().chatCompletion({
      model: "deepseek/test-model",
      messages: [{ role: "user", content: "hi" }],
      reasoningEffort: "none",
    });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.reasoning).toEqual({ effort: "none" });
  });
});
