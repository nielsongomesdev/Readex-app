import { describe, expect, it } from "vitest";
import { nonNegativeInteger } from "./env.js";

describe("nonNegativeInteger", () => {
  it("usa o padrão quando a variável está ausente ou vazia", () => {
    expect(nonNegativeInteger("AI_MONTHLY_LIMIT", undefined, 300)).toBe(300);
    expect(nonNegativeInteger("AI_MONTHLY_LIMIT", "  ", 300)).toBe(300);
  });

  it("aceita inteiros, inclusive zero", () => {
    expect(nonNegativeInteger("AI_MONTHLY_LIMIT", "0", 300)).toBe(0);
    expect(nonNegativeInteger("AI_MONTHLY_LIMIT", "150", 300)).toBe(150);
  });

  it("recusa valor que desligaria o teto em silêncio", () => {
    expect(() => nonNegativeInteger("AI_MONTHLY_LIMIT", "abc", 300)).toThrow("AI_MONTHLY_LIMIT");
    expect(() => nonNegativeInteger("AI_MONTHLY_LIMIT", "-1", 300)).toThrow("AI_MONTHLY_LIMIT");
    expect(() => nonNegativeInteger("AI_MONTHLY_LIMIT", "1.5", 300)).toThrow("AI_MONTHLY_LIMIT");
  });
});
