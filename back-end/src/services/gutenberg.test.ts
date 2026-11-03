import { describe, expect, it } from "vitest";
import {
  cleanCategories,
  displayAuthorName,
  isLiterature,
  normalizeParagraphs,
  paginateParagraphs,
  paginateText,
  parseGutenbergId,
  stripGutenbergBoilerplate,
} from "./gutenberg.service.js";

const MODERN_BOOK = [
  "The Project Gutenberg eBook of Dom Casmurro",
  "This eBook is for the use of anyone anywhere.",
  "*** START OF THE PROJECT GUTENBERG EBOOK DOM CASMURRO ***",
  "",
  "CAPÍTULO PRIMEIRO",
  "",
  "Uma noite destas, vindo da cidade para o Engenho Novo,",
  "encontrei no trem da Central um rapaz.",
  "",
  "*** END OF THE PROJECT GUTENBERG EBOOK DOM CASMURRO ***",
  "Updated editions will replace the previous one.",
].join("\r\n");

const LEGACY_BOOK = [
  "**Welcome To The World of Free Plain Vanilla Electronic Texts**",
  "*END*THE SMALL PRINT! FOR PUBLIC DOMAIN EBOOKS*Ver.04.29.93*END*",
  "",
  "Capítulo I",
  "",
  "Era uma vez um reino distante.",
  "",
  "End of the Project Gutenberg EBook of Exemplo",
].join("\n");

describe("stripGutenbergBoilerplate", () => {
  it("remove cabeçalho e rodapé no formato atual", () => {
    const text = stripGutenbergBoilerplate(MODERN_BOOK);
    expect(text.startsWith("CAPÍTULO PRIMEIRO")).toBe(true);
    expect(text.endsWith("um rapaz.")).toBe(true);
    expect(text).not.toContain("Project Gutenberg");
  });

  it("remove cabeçalho e rodapé no formato antigo", () => {
    const text = stripGutenbergBoilerplate(LEGACY_BOOK);
    expect(text.startsWith("Capítulo I")).toBe(true);
    expect(text.endsWith("reino distante.")).toBe(true);
  });

  it("mantém o texto quando não há marcadores", () => {
    expect(stripGutenbergBoilerplate("Só o texto.\n\nOutro parágrafo.")).toBe("Só o texto.\n\nOutro parágrafo.");
  });
});

describe("normalizeParagraphs", () => {
  it("junta linhas quebradas e separa parágrafos por linha em branco", () => {
    const paragraphs = normalizeParagraphs("Primeira linha\nsegunda linha.\n\n\n   Outro   parágrafo.\n");
    expect(paragraphs).toEqual(["Primeira linha segunda linha.", "Outro parágrafo."]);
  });
});

describe("paginateParagraphs", () => {
  const paragraph = (size: number) => "a".repeat(size - 1) + ".";

  it("respeita o limite sem cortar parágrafos", () => {
    const pages = paginateParagraphs([paragraph(900), paragraph(900), paragraph(300)], 1600, 2400);
    expect(pages).toEqual([paragraph(900), `${paragraph(900)}\n\n${paragraph(300)}`]);
  });

  it("divide parágrafos longos em fim de frase", () => {
    const sentence = "Frase longa com várias palavras para ocupar espaço. ";
    const long = sentence.repeat(60).trim();
    const pages = paginateParagraphs([long], 1600, 2400);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.every((page) => page.length <= 1700)).toBe(true);
    expect(pages.every((page) => page.trim().endsWith("."))).toBe(true);
  });

  it("nunca gera página vazia", () => {
    expect(paginateParagraphs([])).toEqual([]);
    expect(paginateText("*** START OF THE PROJECT GUTENBERG EBOOK X ***\n\n\n*** END OF THE PROJECT GUTENBERG EBOOK X ***")).toEqual([]);
  });
});

describe("isLiterature", () => {
  it("aceita ficção e poesia", () => {
    expect(isLiterature({ subjects: ["Adultery -- Fiction"], bookshelves: [] })).toBe(true);
    expect(isLiterature({ subjects: ["Epic poetry, Portuguese"], bookshelves: [] })).toBe(true);
  });

  it("recusa dicionários, bíblias e obras sem assunto literário", () => {
    expect(isLiterature({ subjects: ["Portuguese language -- Dictionaries"], bookshelves: [] })).toBe(false);
    expect(isLiterature({ subjects: ["Bible"], bookshelves: [] })).toBe(false);
    expect(isLiterature({ subjects: ["Portugal -- History"], bookshelves: [] })).toBe(false);
  });
});

describe("parseGutenbergId e nomes", () => {
  it("reconhece só ids no formato PG<número>", () => {
    expect(parseGutenbergId("PG55752")).toBe(55752);
    expect(parseGutenbergId("OL15719630W")).toBeNull();
    expect(parseGutenbergId("pg1")).toBeNull();
  });

  it("converte 'Sobrenome, Nome' para exibição", () => {
    expect(displayAuthorName("Verne, Jules")).toBe("Jules Verne");
    expect(displayAuthorName("Machado de Assis")).toBe("Machado de Assis");
  });

  it("limpa categorias e prefere assuntos específicos a Fiction", () => {
    expect(cleanCategories(["Fiction", "Adultery -- Fiction", "Brazil -- Fiction", "adultery -- Social aspects"])).toEqual(["Adultery", "Brazil"]);
  });
});
