import { describe, expect, it } from "vitest";
import { isQuotaError } from "./gemini.provider.js";

function quota(error: unknown): boolean {
  return isQuotaError(error, error instanceof Error ? error.message : String(error));
}

describe("isQuotaError", () => {
  it("reconhece cota esgotada pelo status ou pela mensagem", () => {
    expect(quota(Object.assign(new Error("Too Many Requests"), { status: 429 }))).toBe(true);
    expect(quota(new Error("RESOURCE_EXHAUSTED: quota exceeded"))).toBe(true);
    expect(quota(new Error("Rate limit reached"))).toBe(true);
    expect(quota(new Error("got status: 429"))).toBe(true);
  });

  it("não confunde outros erros com cota", () => {
    expect(quota(new Error("model not supported for generateContent"))).toBe(false);
    expect(quota(new Error("failed to generate output"))).toBe(false);
    expect(quota(new Error("request id 14291 failed"))).toBe(false);
  });
});
