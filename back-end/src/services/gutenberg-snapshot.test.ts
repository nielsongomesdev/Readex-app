import { afterEach, describe, expect, it, vi } from "vitest";
import { snapshotBook, snapshotPopular, snapshotSearch } from "./gutenberg-snapshot.js";
import { getGutendexBook, listPopularGutendex, popularListUrl, searchGutendex } from "./gutenberg.service.js";

const DOM_CASMURRO_ID = 55752;
const UNKNOWN_ID = 99999999;

function stubFetchFailure() {
  const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function stubFetchJson(body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("catálogo reserva", () => {
  it("encontra um clássico pelo id", () => {
    expect(snapshotBook(DOM_CASMURRO_ID)?.title).toBe("Dom Casmurro");
    expect(snapshotBook(UNKNOWN_ID)).toBeNull();
  });

  it("lista os mais baixados do idioma, em páginas", () => {
    const first = snapshotPopular("pt", 1);
    const downloads = first?.books.map((book) => book.download_count) ?? [];

    expect(first?.books).toHaveLength(32);
    expect(first?.books.every((book) => book.languages.includes("pt"))).toBe(true);
    expect(downloads).toEqual([...downloads].sort((a, b) => b - a));
    expect(first?.hasMore).toBe(true);
    expect(snapshotPopular("pt", 2)?.hasMore).toBe(false);
    expect(snapshotPopular("pt", 3)).toBeNull();
  });

  it("filtra por assunto e devolve nulo quando nada combina", () => {
    const poetry = snapshotPopular("pt", 1, "poetry");

    expect(poetry?.books.length).toBeGreaterThan(0);
    expect(
      poetry?.books.every((book) => [...book.subjects, ...book.bookshelves].some((label) => /poetry/i.test(label)))
    ).toBe(true);
    expect(snapshotPopular("pt", 1, "assunto-inexistente")).toBeNull();
  });

  it("busca por título e autor ignorando acentos e maiúsculas", () => {
    expect(snapshotSearch("dom casmurro assis", 5).map((book) => book.id)).toContain(DOM_CASMURRO_ID);
    expect(snapshotSearch("LUSIADAS", 5)[0]?.title).toMatch(/Lusíadas/);
    expect(snapshotSearch("livro que não existe aqui", 5)).toEqual([]);
    expect(snapshotSearch("   ", 5)).toEqual([]);
  });
});

describe("Gutendex com reserva", () => {
  it("usa a URL padrão do Gutendex, sem parâmetros redundantes", () => {
    expect(popularListUrl("pt", 1)).toBe("https://gutendex.com/books/?languages=pt");
    expect(popularListUrl("pt", 2)).toBe("https://gutendex.com/books/?languages=pt&page=2");
    expect(popularListUrl("en", 1, "poetry")).toBe("https://gutendex.com/books/?languages=en&topic=poetry");
  });

  it("devolve a lista ao vivo quando o Gutendex responde", async () => {
    const liveBook = { ...snapshotBook(DOM_CASMURRO_ID), id: 1 };
    const fetchMock = stubFetchJson({ count: 1, next: null, results: [liveBook] });

    const page = await listPopularGutendex("pt", 1);

    expect(fetchMock).toHaveBeenCalledWith("https://gutendex.com/books/?languages=pt", expect.anything());
    expect(page).toMatchObject({ source: "live", hasMore: false });
    expect(page.books).toHaveLength(1);
  });

  it("cai para a reserva quando o Gutendex não responde", async () => {
    stubFetchFailure();

    const page = await listPopularGutendex("pt", 1);

    expect(page.source).toBe("snapshot");
    expect(page.books).toHaveLength(32);
  });

  it("mantém o erro quando a reserva não cobre a página pedida", async () => {
    stubFetchFailure();

    await expect(listPopularGutendex("pt", 40)).rejects.toMatchObject({ statusCode: 503 });
  });

  it("abre um clássico da reserva sem chamar o Gutendex", async () => {
    const fetchMock = stubFetchFailure();

    const book = await getGutendexBook(DOM_CASMURRO_ID);

    expect(book?.title).toBe("Dom Casmurro");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("busca na reserva quando o Gutendex falha e mantém o erro se nada combina", async () => {
    stubFetchFailure();

    expect((await searchGutendex("dom casmurro")).map((book) => book.id)).toContain(DOM_CASMURRO_ID);
    await expect(searchGutendex("livro que não existe aqui")).rejects.toMatchObject({ statusCode: 503 });
  });
});
