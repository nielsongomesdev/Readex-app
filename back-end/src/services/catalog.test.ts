import { describe, expect, it } from "vitest";
import { openLibraryParams, volumeCacheTtl } from "./catalog.service.js";

describe("openLibraryParams", () => {
  it("traduz intitle/inauthor para a busca livre do Open Library", () => {
    const params = openLibraryParams('intitle:"O Nome do Vento" inauthor:Rothfuss');
    expect(params.get("q")).toBe("O Nome do Vento Rothfuss");
    expect(params.get("subject")).toBeNull();
  });

  it("usa o filtro de assunto quando há subject", () => {
    const params = openLibraryParams("subject:fiction");
    expect(params.get("subject")).toBe("fiction");
    expect(params.get("q")).toBeNull();
  });

  it("mantém termos soltos junto com o assunto", () => {
    const params = openLibraryParams("subject:fantasy dragões");
    expect(params.get("subject")).toBe("fantasy");
    expect(params.get("q")).toBe("dragões");
  });

  it("passa consultas simples direto para q", () => {
    expect(openLibraryParams("duna").get("q")).toBe("duna");
  });
});

describe("volumeCacheTtl", () => {
  const TEN_MINUTES_MS = 10 * 60 * 1000;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  it("guarda por pouco tempo o volume de reserva montado a partir do banco", () => {
    expect(volumeCacheTtl({ source: "local" })).toBe(TEN_MINUTES_MS);
  });

  it("guarda por um dia o volume que veio do catálogo de origem", () => {
    expect(volumeCacheTtl({ source: "google" })).toBe(ONE_DAY_MS);
    expect(volumeCacheTtl({ source: "openlibrary" })).toBe(ONE_DAY_MS);
    expect(volumeCacheTtl({ source: "gutenberg" })).toBe(ONE_DAY_MS);
  });
});
