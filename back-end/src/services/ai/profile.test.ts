import { describe, expect, it } from "vitest";
import { computeProfileStats, isProfileInsufficient } from "./profile.js";
import type { ReaderContext } from "./common.js";

describe("isProfileInsufficient", () => {
  it("é insuficiente com menos de 2 livros e nenhuma resenha", () => {
    expect(isProfileInsufficient({ shelfCount: 0, reviewCount: 0 })).toBe(true);
    expect(isProfileInsufficient({ shelfCount: 1, reviewCount: 0 })).toBe(true);
  });

  it("é suficiente com 2 livros ou com qualquer resenha", () => {
    expect(isProfileInsufficient({ shelfCount: 2, reviewCount: 0 })).toBe(false);
    expect(isProfileInsufficient({ shelfCount: 0, reviewCount: 1 })).toBe(false);
  });
});

describe("computeProfileStats", () => {
  const context: ReaderContext = {
    firstName: "Bia",
    monthlyGoal: 4,
    favoriteGenres: [],
    reviewCount: 2,
    reviews: [
      { title: "Duna", author: "Frank Herbert", rating: 5, comment: null, createdAt: new Date() },
      { title: "1984", author: "George Orwell", rating: 4, comment: "Bom", createdAt: new Date() },
    ],
    shelf: [
      { bookId: "1", title: "Duna", author: "Frank Herbert", status: "Lido", pagesRead: 600, pageCount: 600, categories: ["Ficção científica"], updatedAt: new Date(), finishedAt: null },
      { bookId: "2", title: "1984", author: "George Orwell", status: "Lido", pagesRead: 300, pageCount: 300, categories: ["Ficção científica", "Distopia"], updatedAt: new Date(), finishedAt: null },
      { bookId: "3", title: "O Hobbit", author: "J. R. R. Tolkien", status: "Lendo", pagesRead: 50, pageCount: 300, categories: ["Fantasia"], updatedAt: new Date(), finishedAt: null },
      { bookId: "4", title: "Filhos de Duna", author: "Frank Herbert", status: "Quero Ler", pagesRead: 0, pageCount: null, categories: [], updatedAt: new Date(), finishedAt: null },
    ],
  };

  it("calcula contagens, média e rankings a partir dos dados reais", () => {
    const stats = computeProfileStats(context);
    expect(stats.booksRead).toBe(2);
    expect(stats.booksReading).toBe(1);
    expect(stats.wantToRead).toBe(1);
    expect(stats.pagesRead).toBe(950);
    expect(stats.averageRating).toBe(4.5);
    expect(stats.topCategories[0]).toEqual({ name: "Ficção científica", count: 2 });
    expect(stats.topAuthors[0]).toEqual({ name: "Frank Herbert", count: 2 });
  });

  it("devolve média nula sem resenhas", () => {
    expect(computeProfileStats({ ...context, reviews: [], reviewCount: 0 }).averageRating).toBeNull();
  });
});
