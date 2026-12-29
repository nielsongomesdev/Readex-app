import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PAUSE_AFTER_FAILURE_MS = 5 * 60 * 1000;
const UNKNOWN_QUERY = "livro que a reserva não tem zzz";

async function loadService() {
  vi.resetModules();
  return import("./gutenberg.service.js");
}

function stubFetchFailure() {
  const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Gutendex fora do ar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("para de chamar o Gutendex por alguns minutos depois de uma falha de rede", async () => {
    const { searchGutendex } = await loadService();
    const fetchMock = stubFetchFailure();

    await expect(searchGutendex(UNKNOWN_QUERY)).rejects.toThrow();
    await expect(searchGutendex(UNKNOWN_QUERY)).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("continua respondendo pela reserva durante a pausa", async () => {
    const { listPopularGutendex } = await loadService();
    const fetchMock = stubFetchFailure();

    await listPopularGutendex("pt", 1);
    const page = await listPopularGutendex("pt", 1);

    expect(page.source).toBe("snapshot");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("volta a chamar o Gutendex quando a pausa termina", async () => {
    const { searchGutendex } = await loadService();
    const fetchMock = stubFetchFailure();
    await expect(searchGutendex(UNKNOWN_QUERY)).rejects.toThrow();

    vi.advanceTimersByTime(PAUSE_AFTER_FAILURE_MS);
    await expect(searchGutendex(UNKNOWN_QUERY)).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("não entra em pausa quando o Gutendex responde com erro HTTP", async () => {
    const { searchGutendex } = await loadService();
    const fetchMock = vi.fn().mockImplementation(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchGutendex(UNKNOWN_QUERY)).rejects.toThrow();
    await expect(searchGutendex(UNKNOWN_QUERY)).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
