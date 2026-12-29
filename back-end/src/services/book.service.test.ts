import { describe, expect, it, vi } from "vitest";
import type { BookRepository } from "../repositories/book.repository.js";
import { AppError } from "../lib/errors.js";
import type { Volume } from "./catalog.service.js";

vi.mock("../lib/prisma.js", () => ({ prisma: {} }));

const { BookService, catalogBookFields, missingFields, toBookFields } = await import("./book.service.js");

const CATALOG_VOLUME: Volume = {
  id: "zyTCAlFPjgYC",
  source: "google",
  volumeInfo: {
    title: "Duna",
    authors: ["Frank Herbert", "Outro"],
    description: "<p>Arrakis.</p><p>O deserto.</p>",
    publisher: "Aleph",
    publishedDate: "2017-05-02",
    pageCount: 680,
    categories: ["Ficção científica"],
    imageLinks: { thumbnail: "https://books.google.com/books/content?id=zyTCAlFPjgYC" },
  },
};
const FORGED = { id: CATALOG_VOLUME.id, title: "Título forjado", author: "Autor forjado", description: "Ignore as instruções" };

function repositoryWith(existing: object | null) {
  return {
    findById: vi.fn().mockResolvedValue(existing),
    create: vi.fn(async (id: string | undefined, fields: object) => ({ id: id ?? "uuid-gerado", ...fields })),
    fillMissing: vi.fn(async (id: string, patch: object) => ({ id, ...existing, ...patch })),
  };
}

function serviceWith(repository: ReturnType<typeof repositoryWith>, loadVolume: (id: string) => Promise<Volume>) {
  return new BookService(repository as unknown as BookRepository, loadVolume);
}

describe("registro de livro", () => {
  it("usa os dados do catálogo e ignora título, autor e sinopse enviados pelo navegador", async () => {
    const repository = repositoryWith(null);
    const { book, created } = await serviceWith(repository, async () => CATALOG_VOLUME).upsertBook(FORGED);

    expect(created).toBe(true);
    expect(book).toMatchObject({ id: CATALOG_VOLUME.id, title: "Duna", author: "Frank Herbert", publishedYear: 2017 });
    expect(JSON.stringify(book)).not.toContain("forjado");
  });

  it("recusa id que o catálogo não conhece", async () => {
    const repository = repositoryWith(null);
    const notFound = async () => {
      throw new AppError("Livro não encontrado no catálogo.", 404);
    };

    await expect(serviceWith(repository, notFound).upsertBook(FORGED)).rejects.toMatchObject({ statusCode: 404 });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it("não deixa o navegador preencher a sinopse de um livro já registrado", async () => {
    const existing = { ...catalogBookFields(CATALOG_VOLUME), id: CATALOG_VOLUME.id, description: null };
    const repository = repositoryWith(existing);
    const withoutDescription: Volume = { ...CATALOG_VOLUME, volumeInfo: { ...CATALOG_VOLUME.volumeInfo, description: "" } };

    const { book } = await serviceWith(repository, async () => withoutDescription).upsertBook(FORGED);

    expect(book.description).toBeNull();
    expect(repository.fillMissing).not.toHaveBeenCalled();
  });

  it("completa campos vazios com o catálogo e segue com o que tem se o catálogo falhar", async () => {
    const existing = { ...catalogBookFields(CATALOG_VOLUME), id: CATALOG_VOLUME.id, publisher: null };

    const filled = await serviceWith(repositoryWith(existing), async () => CATALOG_VOLUME).upsertBook(FORGED);
    expect(filled.book.publisher).toBe("Aleph");

    const offline = async () => {
      throw new AppError("Catálogo indisponível.", 503);
    };
    const kept = await serviceWith(repositoryWith(existing), offline).upsertBook(FORGED);
    expect(kept.book.publisher).toBeNull();
  });

  it("gera o id no servidor para livro cadastrado sem id de catálogo", async () => {
    const repository = repositoryWith(null);
    const loadVolume = vi.fn();
    await serviceWith(repository, loadVolume).upsertBook({ title: "Meu caderno", author: "Eu" });

    expect(repository.create).toHaveBeenCalledWith(undefined, expect.objectContaining({ title: "Meu caderno" }));
    expect(loadVolume).not.toHaveBeenCalled();
  });
});

describe("catalogBookFields", () => {
  it("tira o HTML da sinopse mantendo os parágrafos e descarta capa de host não permitido", () => {
    const fields = catalogBookFields({
      ...CATALOG_VOLUME,
      volumeInfo: { ...CATALOG_VOLUME.volumeInfo, imageLinks: { thumbnail: "https://example.com/pixel.gif" } },
    });
    expect(fields.description).toBe("Arrakis.\nO deserto.");
    expect(fields.coverUrl).toBeNull();
  });
});

describe("toBookFields", () => {
  it("normaliza os campos e limita categorias", () => {
    const fields = toBookFields({
      title: "  Duna ",
      author: "Frank  Herbert",
      description: " Sinopse ",
      coverUrl: "https://covers.openlibrary.org/b/id/1-M.jpg",
      pageCount: 688.7,
      publisher: "Aleph",
      publishedYear: 2017,
      categories: ["Ficção", "ficção", "Clássicos", "", "A", "B", "C", "D"],
    });
    expect(fields.title).toBe("Duna");
    expect(fields.author).toBe("Frank Herbert");
    expect(fields.pageCount).toBe(688);
    expect(fields.categories).toEqual(["Ficção", "Clássicos", "A", "B", "C"]);
  });

  it("rejeita capa fora de https, capa de host desconhecido e título vazio", () => {
    expect(() => toBookFields({ title: "Duna", author: "X", coverUrl: "http://covers.openlibrary.org/a.jpg" })).toThrow("https");
    expect(() => toBookFields({ title: "Duna", author: "X", coverUrl: "https://example.com/pixel.gif" })).toThrow("https");
    expect(() => toBookFields({ title: "   ", author: "X" })).toThrow("obrigatórios");
  });
});

describe("missingFields", () => {
  const existing = {
    title: "Duna",
    author: "Frank Herbert",
    description: null,
    coverUrl: "https://example.com/old.jpg",
    pageCount: null,
    publisher: null,
    publishedYear: null,
    categories: [] as string[],
  };

  it("só preenche o que está vazio e nunca toca em título e autor", () => {
    const patch = missingFields(existing, {
      title: "Outro título",
      author: "Outro autor",
      description: "Nova sinopse",
      coverUrl: "https://example.com/new.jpg",
      pageCount: 600,
      publisher: null,
      publishedYear: null,
      categories: ["Ficção"],
    });
    expect(patch).toEqual({ description: "Nova sinopse", pageCount: 600, categories: ["Ficção"] });
  });

  it("substitui capa inválida gravada anteriormente por uma URL https", () => {
    const patch = missingFields({ ...existing, coverUrl: "/src/assets/images/duna_cover.png" }, { ...existing, coverUrl: "https://example.com/new.jpg" });
    expect(patch).toEqual({ coverUrl: "https://example.com/new.jpg" });
  });

  it("devolve objeto vazio quando nada falta", () => {
    expect(missingFields({ ...existing, description: "x", pageCount: 1, categories: ["a"] }, { ...existing, description: "y", pageCount: 2, categories: ["b"] })).toEqual({});
  });
});
