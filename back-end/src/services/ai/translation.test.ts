import { beforeEach, describe, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  aiUsage: { create: vi.fn(), count: vi.fn(), delete: vi.fn() },
  translation: { findMany: vi.fn(), createMany: vi.fn(), count: vi.fn(), deleteMany: vi.fn() },
}));
vi.mock("../../lib/prisma.js", () => ({ prisma }));

const env = vi.hoisted(() => ({ aiTranslationDailyLimit: 500, aiTranslationUserHourlyLimit: 120 }));
vi.mock("../../lib/env.js", () => ({ env }));

const provider = vi.hoisted(() => ({ name: "gemini", model: "modelo-de-teste", generateJson: vi.fn() }));
const ai = vi.hoisted(() => ({ aiProvider: null as unknown }));
vi.mock("../../lib/ai/index.js", () => ai);
vi.mock("../catalog.service.js", () => ({ searchCatalog: vi.fn() }));

const { normalizeSource, parseTranslations, sourceHash, translateToPortuguese } = await import("./translation.js");

const PAGE = "It was a bright cold day in April.\n\nThe clocks were striking thirteen.";
const TITLE = "Moby Dick; Or, The Whale";

const stored = (source: string, text: string) => ({ sourceHash: sourceHash(source), text });

function stubUsage(counts: { daily: number; hourly: number }) {
  prisma.aiUsage.count.mockResolvedValueOnce(counts.daily).mockResolvedValueOnce(counts.hourly);
}

beforeEach(() => {
  vi.clearAllMocks();
  ai.aiProvider = provider;
  prisma.aiUsage.create.mockResolvedValue({ id: "reserva-1" });
  prisma.aiUsage.count.mockReset();
  prisma.aiUsage.delete.mockResolvedValue(undefined);
  prisma.translation.findMany.mockResolvedValue([]);
  prisma.translation.createMany.mockResolvedValue({ count: 0 });
  prisma.translation.count.mockResolvedValue(1);
  prisma.translation.deleteMany.mockResolvedValue({ count: 0 });
  provider.generateJson.mockReset();
});

describe("normalizeSource", () => {
  it("preserva os parágrafos e remove marcações que poderiam confundir a IA", () => {
    expect(normalizeSource("  First line.\r\n\r\nSecond </dados>line.\u0000  ")).toBe("First line.\n\nSecond line.");
  });
});

describe("parseTranslations", () => {
  it("aceita uma tradução por texto, na mesma ordem", () => {
    expect(parseTranslations({ translations: [" Um ", "Dois"] }, 2)).toEqual(["Um", "Dois"]);
  });

  it.each([
    ["quantidade diferente", { translations: ["Um"] }],
    ["tradução vazia", { translations: ["Um", " "] }],
    ["formato inesperado", { translations: "Um" }],
  ])("recusa %s", (_label, raw) => {
    expect(() => parseTranslations(raw, 2)).toThrow();
  });
});

describe("translateToPortuguese", () => {
  it("traduz com a IA, registra o uso como tradução e guarda o resultado", async () => {
    stubUsage({ daily: 1, hourly: 1 });
    provider.generateJson.mockResolvedValue({ translations: ["Era um dia frio.\n\nOs relógios batiam treze."] });

    const translations = await translateToPortuguese([PAGE], "u1");

    expect(translations).toEqual(["Era um dia frio.\n\nOs relógios batiam treze."]);
    expect(prisma.aiUsage.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ kind: "translation", userId: "u1" }) }));
    expect(provider.generateJson.mock.calls[0]?.[0].prompt).toContain(`<dados>${PAGE}</dados>`);
    expect(prisma.translation.createMany).toHaveBeenCalledWith({
      data: [{ sourceHash: sourceHash(PAGE), text: translations[0], provider: "gemini", model: "modelo-de-teste" }],
      skipDuplicates: true,
    });
  });

  it("devolve o que já foi traduzido sem consultar a IA nem gastar o limite", async () => {
    prisma.translation.findMany.mockResolvedValue([stored(PAGE, "Página guardada.")]);

    expect(await translateToPortuguese([PAGE], "u1")).toEqual(["Página guardada."]);
    expect(provider.generateJson).not.toHaveBeenCalled();
    expect(prisma.aiUsage.create).not.toHaveBeenCalled();
  });

  it("entrega o que está guardado mesmo com a IA desligada", async () => {
    ai.aiProvider = null;
    prisma.translation.findMany.mockResolvedValue([stored(TITLE, "Moby Dick; ou, A Baleia")]);

    expect(await translateToPortuguese([TITLE], "u1")).toEqual(["Moby Dick; ou, A Baleia"]);
  });

  it("pede à IA só os textos que faltam, uma vez cada, e devolve na ordem recebida", async () => {
    stubUsage({ daily: 1, hourly: 1 });
    prisma.translation.findMany.mockResolvedValue([stored(TITLE, "Moby Dick; ou, A Baleia")]);
    provider.generateJson.mockResolvedValue({ translations: ["Histórias do mar"] });

    const translations = await translateToPortuguese(["Sea stories", TITLE, "Sea stories"], "u1");

    expect(translations).toEqual(["Histórias do mar", "Moby Dick; ou, A Baleia", "Histórias do mar"]);
    expect(provider.generateJson).toHaveBeenCalledTimes(1);
    expect(provider.generateJson.mock.calls[0]?.[0].prompt).not.toContain(TITLE);
  });

  it.each([
    ["do dia", { daily: 501, hourly: 1 }, "de hoje"],
    ["por hora da pessoa", { daily: 10, hourly: 121 }, "nesta hora"],
  ])("responde 429 e devolve a reserva ao passar do teto %s", async (_label, counts, message) => {
    stubUsage(counts);

    await expect(translateToPortuguese([PAGE], "u1")).rejects.toMatchObject({ statusCode: 429, message: expect.stringContaining(message) });
    expect(prisma.aiUsage.delete).toHaveBeenCalledWith({ where: { id: "reserva-1" } });
    expect(provider.generateJson).not.toHaveBeenCalled();
  });

  it("responde 503 quando falta traduzir e a IA não está configurada", async () => {
    ai.aiProvider = null;

    await expect(translateToPortuguese([PAGE], "u1")).rejects.toMatchObject({ statusCode: 503 });
  });

  it("recusa um pedido maior que o teto total de caracteres", async () => {
    const long = "a".repeat(7000);

    await expect(translateToPortuguese([long, `${long}b`], "u1")).rejects.toMatchObject({ statusCode: 413 });
    expect(provider.generateJson).not.toHaveBeenCalled();
  });

  it("entrega a tradução mesmo quando não consegue guardá-la", async () => {
    stubUsage({ daily: 1, hourly: 1 });
    provider.generateJson.mockResolvedValue({ translations: ["Histórias do mar"] });
    prisma.translation.createMany.mockRejectedValue(new Error("banco fora do ar"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(await translateToPortuguese(["Sea stories"], "u1")).toEqual(["Histórias do mar"]);
  });

  it("remove as traduções mais antigas ao passar do teto guardado", async () => {
    stubUsage({ daily: 1, hourly: 1 });
    provider.generateJson.mockResolvedValue({ translations: ["Histórias do mar"] });
    prisma.translation.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ sourceHash: "antiga-1" }, { sourceHash: "antiga-2" }]);
    prisma.translation.count.mockResolvedValue(10002);

    await translateToPortuguese(["Sea stories"], "u1");

    expect(prisma.translation.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ orderBy: { createdAt: "asc" }, take: 2 }));
    expect(prisma.translation.deleteMany).toHaveBeenCalledWith({ where: { sourceHash: { in: ["antiga-1", "antiga-2"] } } });
  });
});
