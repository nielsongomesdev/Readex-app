import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/prisma.js", () => ({ prisma: {} }));

const { finishedAtFor } = await import("./shelf.service.js");

const NOW = new Date("2026-12-29T12:00:00Z");
const FINISHED_BEFORE = new Date("2026-03-10T12:00:00Z");

describe("finishedAtFor", () => {
  it("grava a data atual na primeira vez que o livro é concluído", () => {
    expect(finishedAtFor("Lido", null, NOW)).toBe(NOW);
    expect(finishedAtFor("Lido", { status: "Lendo", finishedAt: null }, NOW)).toBe(NOW);
  });

  it("preserva a data quando o livro já estava concluído", () => {
    expect(finishedAtFor("Lido", { status: "Lido", finishedAt: FINISHED_BEFORE }, NOW)).toBe(FINISHED_BEFORE);
  });

  it("apaga a data quando o livro deixa de estar concluído", () => {
    expect(finishedAtFor("Lendo", { status: "Lido", finishedAt: FINISHED_BEFORE }, NOW)).toBeNull();
    expect(finishedAtFor("Quero Ler", { status: "Lido", finishedAt: FINISHED_BEFORE }, NOW)).toBeNull();
  });
});
