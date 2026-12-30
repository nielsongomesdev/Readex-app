import { describe, expect, it } from "vitest";
import { FAMOUS_CLASSIC_IDS } from "./famous-classics.js";
import { snapshotBook } from "./gutenberg-snapshot.js";
import { textFormatUrl } from "./gutenberg.service.js";

const books = FAMOUS_CLASSIC_IDS.map((id) => ({ id, book: snapshotBook(id) }));

describe("clássicos famosos", () => {
  it("não repete nenhuma obra", () => {
    expect(new Set(FAMOUS_CLASSIC_IDS).size).toBe(FAMOUS_CLASSIC_IDS.length);
  });

  it("só lista obras que existem no catálogo reserva", () => {
    const missing = books.filter(({ book }) => !book).map(({ id }) => id);

    expect(missing).toEqual([]);
  });

  it("só lista obras com capa e texto para ler", () => {
    const incomplete = books.filter(({ book }) => !book || !book.formats["image/jpeg"] || !textFormatUrl(book)).map(({ id }) => id);

    expect(incomplete).toEqual([]);
  });

  it("começa pelas obras em português e segue com as em inglês", () => {
    const languages = books.map(({ book }) => book?.languages[0]);
    const firstEnglish = languages.indexOf("en");

    expect(languages[0]).toBe("pt");
    expect(languages.slice(firstEnglish).every((language) => language === "en")).toBe(true);
  });
});
