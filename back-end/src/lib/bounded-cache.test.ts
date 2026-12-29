import { afterEach, describe, expect, it, vi } from "vitest";
import { BoundedCache } from "./bounded-cache.js";

const ONE_MINUTE_MS = 60_000;

afterEach(() => vi.useRealTimers());

describe("BoundedCache", () => {
  it("descarta a entrada mais antiga ao passar do teto", () => {
    const cache = new BoundedCache<number>(2);
    cache.set("a", 1, ONE_MINUTE_MS);
    cache.set("b", 2, ONE_MINUTE_MS);
    cache.set("c", 3, ONE_MINUTE_MS);

    expect(cache.size).toBe(2);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("c")).toBe(3);
  });

  it("remove a entrada vencida na leitura", () => {
    vi.useFakeTimers();
    const cache = new BoundedCache<number>(2);
    cache.set("a", 1, ONE_MINUTE_MS);
    vi.advanceTimersByTime(ONE_MINUTE_MS + 1);

    expect(cache.get("a")).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it("regravar a mesma chave não expulsa as outras", () => {
    const cache = new BoundedCache<number>(2);
    cache.set("a", 1, ONE_MINUTE_MS);
    cache.set("b", 2, ONE_MINUTE_MS);
    cache.set("b", 20, ONE_MINUTE_MS);

    expect(cache.get("a")).toBe(1);
    expect(cache.get("b")).toBe(20);
  });
});
