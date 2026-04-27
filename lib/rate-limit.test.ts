import { describe, expect, it } from "vitest";
import { checkRateLimit } from "./rate-limit";

function requestForIp(ip: string) {
  return new Request("https://example.com/api/test", {
    headers: {
      "x-forwarded-for": ip,
    },
  });
}

describe("checkRateLimit", () => {
  it("allows requests below the limit", () => {
    const keyPrefix = `test:allow:${crypto.randomUUID()}`;

    expect(
      checkRateLimit(requestForIp("203.0.113.10"), {
        keyPrefix,
        limit: 2,
        windowMs: 60_000,
      }),
    ).toBeNull();
    expect(
      checkRateLimit(requestForIp("203.0.113.10"), {
        keyPrefix,
        limit: 2,
        windowMs: 60_000,
      }),
    ).toBeNull();
  });

  it("returns 429 after the limit is exceeded", () => {
    const keyPrefix = `test:block:${crypto.randomUUID()}`;

    expect(
      checkRateLimit(requestForIp("203.0.113.11"), {
        keyPrefix,
        limit: 1,
        windowMs: 60_000,
      }),
    ).toBeNull();

    const response = checkRateLimit(requestForIp("203.0.113.11"), {
      keyPrefix,
      limit: 1,
      windowMs: 60_000,
    });

    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBeTruthy();
  });
});
