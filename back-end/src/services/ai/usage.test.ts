import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AiProvider } from "../../lib/ai/provider.js";

const aiUsage = vi.hoisted(() => ({ create: vi.fn(), count: vi.fn(), delete: vi.fn() }));
vi.mock("../../lib/prisma.js", () => ({ prisma: { aiUsage } }));

const env = vi.hoisted(() => ({ aiMonthlyLimit: 300, aiUserHourlyLimit: 20, aiUserDailyLimit: 40 }));
vi.mock("../../lib/env.js", () => ({ env }));
vi.mock("../../lib/ai/index.js", () => ({ aiProvider: null }));
vi.mock("../catalog.service.js", () => ({ searchCatalog: vi.fn() }));

const { reserveUsage } = await import("./common.js");

const PROVIDER = { name: "gemini", model: "modelo-de-teste" } as AiProvider;
const RESERVATION_ID = "reserva-1";

function stubCounts(counts: { monthly: number; daily: number; hourly: number }) {
  aiUsage.count
    .mockResolvedValueOnce(counts.monthly)
    .mockResolvedValueOnce(counts.daily)
    .mockResolvedValueOnce(counts.hourly);
}

beforeEach(() => {
  aiUsage.create.mockReset().mockResolvedValue({ id: RESERVATION_ID });
  aiUsage.count.mockReset();
  aiUsage.delete.mockReset().mockResolvedValue(undefined);
});

describe("reserveUsage", () => {
  it("registra o uso antes de consultar o provedor e mantém o registro", async () => {
    stubCounts({ monthly: 300, daily: 40, hourly: 20 });

    await reserveUsage("assistant", "u1", PROVIDER);

    expect(aiUsage.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: { kind: "assistant", userId: "u1", provider: "gemini", model: "modelo-de-teste" } })
    );
    expect(aiUsage.delete).not.toHaveBeenCalled();
  });

  it("não conta as traduções no orçamento dos outros recursos de IA", async () => {
    stubCounts({ monthly: 1, daily: 1, hourly: 1 });

    await reserveUsage("assistant", "u1", PROVIDER);

    expect(aiUsage.count).toHaveBeenCalledTimes(3);
    for (const [query] of aiUsage.count.mock.calls) {
      expect(query.where.kind).toEqual({ not: "translation" });
    }
  });

  it.each([
    ["mensal", { monthly: 301, daily: 1, hourly: 1 }, "mensal"],
    ["por hora", { monthly: 10, daily: 5, hourly: 21 }, "nesta hora"],
    ["por dia", { monthly: 10, daily: 41, hourly: 3 }, "de hoje"],
  ])("devolve a reserva e responde 429 ao passar do teto %s", async (_label, counts, message) => {
    stubCounts(counts);

    await expect(reserveUsage("assistant", "u1", PROVIDER)).rejects.toMatchObject({
      statusCode: 429,
      message: expect.stringContaining(message),
    });
    expect(aiUsage.delete).toHaveBeenCalledWith({ where: { id: RESERVATION_ID } });
  });
});
