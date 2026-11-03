import { describe, expect, it } from "vitest";
import { missingFields, toBookFields } from "./book.service.js";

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
