import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../lib/errors.js";
import type { GutendexBook } from "./gutenberg.service.js";

const prisma = vi.hoisted(() => ({
  readingText: { findUnique: vi.fn(), upsert: vi.fn(), count: vi.fn(), findMany: vi.fn(), deleteMany: vi.fn() },
  readingLookup: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  book: { findUnique: vi.fn(), updateMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("../lib/prisma.js", () => ({ prisma }));

const gutenberg = vi.hoisted(() => ({
  downloadGutenbergText: vi.fn(),
  getGutendexBook: vi.fn(),
  searchGutendex: vi.fn(),
  listPopularGutendex: vi.fn(),
  listPopularSnapshot: vi.fn(),
}));
vi.mock("./gutenberg.service.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./gutenberg.service.js")>()),
  ...gutenberg,
}));
const catalog = vi.hoisted(() => ({ forgetCatalogVolume: vi.fn() }));
vi.mock("./catalog.service.js", () => ({
  getCatalogVolume: vi.fn().mockRejectedValue(new Error("catálogo indisponível")),
  searchCatalog: vi.fn(),
  ...catalog,
}));

const { getPublicDomainLibrary, getReadingAvailability, getReadingText } = await import("./reading.service.js");

const STORED_TEXT_LIMIT = 60;
const BOOK_TEXT = "Uma noite destas, vindo da cidade para o Engenho Novo, encontrei no trem da Central um rapaz.";

function gutendexBook(overrides: Partial<GutendexBook> = {}): GutendexBook {
  return {
    id: 55752,
    title: "Dom Casmurro",
    authors: [{ name: "Machado de Assis" }],
    subjects: ["Fiction"],
    bookshelves: [],
    languages: ["pt"],
    copyright: false,
    formats: { "text/plain; charset=utf-8": "https://www.gutenberg.org/ebooks/55752.txt.utf-8" },
    download_count: 100,
    ...overrides,
  } as GutendexBook;
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.readingText.findUnique.mockResolvedValue(null);
  prisma.readingText.upsert.mockResolvedValue(undefined);
  prisma.readingText.count.mockResolvedValue(1);
  prisma.readingLookup.findUnique.mockResolvedValue(null);
  prisma.readingLookup.upsert.mockResolvedValue(undefined);
  prisma.$transaction.mockResolvedValue(undefined);
  prisma.book.updateMany.mockResolvedValue({ count: 0 });
  gutenberg.getGutendexBook.mockResolvedValue(gutendexBook());
  gutenberg.downloadGutenbergText.mockResolvedValue(BOOK_TEXT);
});

describe("texto de clássicos", () => {
  it("descarta o volume em cache depois de gravar o texto, para o total de páginas aparecer", async () => {
    await getReadingText("PG55752");

    expect(catalog.forgetCatalogVolume).toHaveBeenCalledWith("PG55752");
  });

  it("preenche o total de páginas do livro já registrado sem total", async () => {
    const availability = await getReadingAvailability("PG55752");

    expect(prisma.book.updateMany).toHaveBeenCalledWith({
      where: { id: "PG55752", pageCount: null },
      data: { pageCount: availability.full?.pageCount },
    });
  });

  it("não grava o total de páginas quando o texto veio de uma busca aproximada por título", async () => {
    prisma.readingLookup.findUnique.mockResolvedValue({ bookId: "volume-google", kind: "full", externalId: "55752", checkedAt: new Date() });
    prisma.readingText.findUnique.mockResolvedValue({ bookId: "volume-google", externalId: "55752", title: "Dom Casmurro", pageCount: 292, pages: [BOOK_TEXT] });

    const availability = await getReadingAvailability("volume-google");

    expect(availability.kind).toBe("full");
    expect(prisma.book.updateMany).not.toHaveBeenCalled();
  });

  it("baixa o livro uma única vez quando chegam pedidos simultâneos", async () => {
    const [first, second] = await Promise.all([getReadingText("PG55752"), getReadingText("PG55752")]);

    expect(gutenberg.downloadGutenbergText).toHaveBeenCalledTimes(1);
    expect(first.pages).toEqual(second.pages);
  });

  it("permite baixar de novo depois que o primeiro download termina", async () => {
    await getReadingText("PG55752");
    await getReadingText("PG55752");
    expect(gutenberg.downloadGutenbergText).toHaveBeenCalledTimes(2);
  });

  it("remove os textos mais antigos ao passar do teto, sem tocar no recém-gravado", async () => {
    prisma.readingText.count.mockResolvedValue(STORED_TEXT_LIMIT + 2);
    prisma.readingText.findMany.mockResolvedValue([{ bookId: "PG1" }, { bookId: "PG2" }]);

    await getReadingText("PG55752");

    expect(prisma.readingText.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { bookId: { not: "PG55752" } }, orderBy: { createdAt: "asc" }, take: 2 })
    );
    expect(prisma.readingText.deleteMany).toHaveBeenCalledWith({ where: { bookId: { in: ["PG1", "PG2"] } } });
    expect(prisma.readingLookup.deleteMany).toHaveBeenCalledWith({ where: { bookId: { in: ["PG1", "PG2"] } } });
  });

  it("não remove nada enquanto o acervo guardado cabe no teto", async () => {
    prisma.readingText.count.mockResolvedValue(STORED_TEXT_LIMIT);
    await getReadingText("PG55752");
    expect(prisma.readingText.deleteMany).not.toHaveBeenCalled();
  });
});

describe("disponibilidade de leitura de um livro comum", () => {
  const BOOK_ID = "google-volume-1";

  beforeEach(() => {
    prisma.book.findUnique.mockResolvedValue({ title: "Dom Casmurro", author: "Machado de Assis" });
    gutenberg.searchGutendex.mockResolvedValue([gutendexBook()]);
  });

  it("cai para amostra e lembra a decisão quando o texto é grande demais", async () => {
    gutenberg.downloadGutenbergText.mockRejectedValue(new AppError("Este livro é grande demais para leitura no app.", 413));

    const availability = await getReadingAvailability(BOOK_ID);

    expect(availability.kind).toBe("sample");
    expect(prisma.readingLookup.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { bookId: BOOK_ID }, create: expect.objectContaining({ kind: "none" }) })
    );
  });

  it("cai para amostra sem gravar nada quando o acervo está fora do ar", async () => {
    gutenberg.downloadGutenbergText.mockRejectedValue(new AppError("Acervo indisponível.", 503));

    const availability = await getReadingAvailability(BOOK_ID);

    expect(availability.kind).toBe("sample");
    expect(prisma.readingLookup.upsert).not.toHaveBeenCalled();
  });

  it("entrega o texto completo quando o download funciona", async () => {
    const availability = await getReadingAvailability(BOOK_ID);
    expect(availability.kind).toBe("full");
  });
});

describe("biblioteca de domínio público", () => {
  const CACHE_LIMIT = 200;

  beforeEach(() => {
    gutenberg.listPopularGutendex.mockResolvedValue({ books: [], hasMore: false, source: "live" });
    gutenberg.listPopularSnapshot.mockReturnValue(null);
  });

  it("trata o mesmo tema com maiúsculas ou espaços como uma única consulta", async () => {
    await getPublicDomainLibrary("pt", 1, "Romance");
    await getPublicDomainLibrary("pt", 1, "  romance ");

    expect(gutenberg.listPopularGutendex).toHaveBeenCalledTimes(1);
    expect(gutenberg.listPopularGutendex).toHaveBeenCalledWith("pt", 1, "romance");
  });

  it("não guarda mais consultas do que o teto do cache", async () => {
    const firstTopic = "tema-0";
    for (let index = 0; index <= CACHE_LIMIT; index += 1) {
      await getPublicDomainLibrary("en", 1, `tema-${index}`);
    }
    gutenberg.listPopularGutendex.mockClear();

    await getPublicDomainLibrary("en", 1, firstTopic);

    expect(gutenberg.listPopularGutendex).toHaveBeenCalledTimes(1);
  });

  it("responde na hora com o acervo embutido enquanto o acervo ao vivo não responde", async () => {
    gutenberg.listPopularSnapshot.mockReturnValue({ books: [gutendexBook()], hasMore: false, source: "snapshot" });
    gutenberg.listPopularGutendex.mockReturnValue(new Promise(() => undefined));

    const library = await getPublicDomainLibrary("pt", 1, "espera");

    expect(library.items.map((item) => item.title)).toEqual(["Dom Casmurro"]);
  });

  it("troca o acervo embutido pelo acervo ao vivo assim que ele responde", async () => {
    const liveBook = gutendexBook({ id: 54829, title: "Memórias Póstumas de Brás Cubas" });
    gutenberg.listPopularSnapshot.mockReturnValue({ books: [gutendexBook()], hasMore: false, source: "snapshot" });
    gutenberg.listPopularGutendex.mockResolvedValue({ books: [liveBook], hasMore: true, source: "live" });

    await getPublicDomainLibrary("pt", 1, "troca");
    await vi.waitFor(() => expect(gutenberg.listPopularGutendex).toHaveBeenCalledTimes(1));
    const refreshed = await getPublicDomainLibrary("pt", 1, "troca");

    expect(refreshed.items.map((item) => item.title)).toEqual(["Memórias Póstumas de Brás Cubas"]);
    expect(refreshed.hasMore).toBe(true);
  });

  it("consulta o acervo ao vivo uma única vez quando chegam pedidos simultâneos", async () => {
    await Promise.all([getPublicDomainLibrary("pt", 1, "juntos"), getPublicDomainLibrary("pt", 1, "juntos")]);

    expect(gutenberg.listPopularGutendex).toHaveBeenCalledTimes(1);
  });

  it("mantém o acervo embutido quando o acervo ao vivo falha", async () => {
    gutenberg.listPopularSnapshot.mockReturnValue({ books: [gutendexBook()], hasMore: false, source: "snapshot" });
    gutenberg.listPopularGutendex.mockRejectedValue(new Error("fora do ar"));

    await getPublicDomainLibrary("pt", 1, "falha");
    await vi.waitFor(() => expect(gutenberg.listPopularGutendex).toHaveBeenCalledTimes(1));
    const library = await getPublicDomainLibrary("pt", 1, "falha");

    expect(library.items.map((item) => item.title)).toEqual(["Dom Casmurro"]);
  });
});
