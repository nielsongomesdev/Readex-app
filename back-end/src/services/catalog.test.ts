import { describe, expect, it } from "vitest";
import { openLibraryParams } from "./catalog.service.js";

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
