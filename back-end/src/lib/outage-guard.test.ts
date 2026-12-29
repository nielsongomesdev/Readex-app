import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OutageGuard } from "./outage-guard.js";

const PAUSE_MS = 60_000;

describe("OutageGuard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("começa liberado", () => {
    expect(new OutageGuard(PAUSE_MS).isPaused).toBe(false);
  });

  it("fica em pausa pelo tempo configurado depois de uma falha", () => {
    const guard = new OutageGuard(PAUSE_MS);
    guard.pause();

    vi.advanceTimersByTime(PAUSE_MS - 1);

    expect(guard.isPaused).toBe(true);
  });

  it("libera de novo quando a pausa termina", () => {
    const guard = new OutageGuard(PAUSE_MS);
    guard.pause();

    vi.advanceTimersByTime(PAUSE_MS);

    expect(guard.isPaused).toBe(false);
  });
});
