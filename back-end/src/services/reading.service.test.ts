import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../lib/errors.js";
import type { GutendexBook } from "./gutenberg.service.js";

const prisma = vi.hoisted(() => ({
  readingText: { findUnique: vi.fn(), upsert: vi.fn(), count: vi.fn(), findMany: vi.fn(), deleteMany: vi.fn() },
  readingLookup: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  book: { findUnique: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("../lib/prisma.js", () => ({ prisma }));

const gutenberg = vi.hoisted(() => ({
  downloadGutenbergText: vi.fn(),
  getGutendexBook: vi.fn(),
  searchGutendex: vi.fn(),
  listPopularGutendex: vi.fn(),
}));
vi.mock("./gutenberg.service.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./gutenberg.service.js")>()),
  ...gutenberg,
}));
vi.mock("./catalog.service.js", () => ({
  getCatalogVolume: vi.fn().mockRejectedValue(new Error("catálogo indisponível")),
  searchCatalog: vi.fn(),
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
  gutenberg.getGutendexBook.mockResolvedValue(gutendexBook());
  gutenberg.downloadGutenbergText.mockResolvedValue(BOOK_TEXT);
});

describe("texto de clássicos", () => {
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
});
