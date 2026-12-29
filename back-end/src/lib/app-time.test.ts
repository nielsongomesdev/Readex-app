import { describe, expect, it } from "vitest";
import { monthKey, monthNumber, recentMonthKeys } from "./app-time.js";

describe("mês no fuso do app", () => {
  it("conta no mês certo a leitura concluída na noite do último dia do mês no Brasil", () => {
    const lastNightOfNovemberInBrazil = new Date("2026-12-01T01:30:00Z");
    expect(monthKey(lastNightOfNovemberInBrazil)).toBe("2026-11");
  });

  it("vira o mês à meia-noite de Brasília, não à meia-noite UTC", () => {
    expect(monthKey(new Date("2026-12-01T02:59:59Z"))).toBe("2026-11");
    expect(monthKey(new Date("2026-12-01T03:00:00Z"))).toBe("2026-12");
  });

  it("lista os últimos meses em ordem, atravessando a virada do ano", () => {
    expect(recentMonthKeys(6, new Date("2027-02-15T12:00:00Z"))).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
  });

  it("extrai o número do mês da chave", () => {
    expect(monthNumber("2026-09")).toBe(9);
  });
});
