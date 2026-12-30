import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/prisma.js", () => ({ prisma: {} }));

const { isUnseen, seenUntil } = await import("./follow.service.js");

const SEEN_AT = new Date("2026-12-30T12:00:00.000Z");
const NOW = new Date("2026-12-30T15:00:00.000Z");

describe("isUnseen", () => {
  it("trata todo seguidor como novo para quem nunca abriu os avisos", () => {
    expect(isUnseen(new Date("2026-01-01T00:00:00.000Z"), null)).toBe(true);
  });

  it("marca como novo só quem seguiu depois do último aviso visto", () => {
    expect(isUnseen(new Date("2026-12-30T12:00:00.001Z"), SEEN_AT)).toBe(true);
    expect(isUnseen(SEEN_AT, SEEN_AT)).toBe(false);
    expect(isUnseen(new Date("2026-12-29T12:00:00.000Z"), SEEN_AT)).toBe(false);
  });
});

describe("seenUntil", () => {
  it("aceita a data pedida quando ela já passou", () => {
    expect(seenUntil(SEEN_AT, NOW)).toBe(SEEN_AT);
  });

  it("não deixa marcar como vistos avisos que ainda não existem", () => {
    expect(seenUntil(new Date("2027-06-01T00:00:00.000Z"), NOW)).toBe(NOW);
  });
});
