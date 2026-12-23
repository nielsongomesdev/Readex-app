import { readFileSync } from "node:fs";
import type { GutendexBook } from "./gutenberg.service.js";

const SNAPSHOT_FILE = new URL("../data/gutenberg-snapshot.json", import.meta.url);
const PAGE_SIZE = 32;

export interface SnapshotPage {
  books: GutendexBook[];
  hasMore: boolean;
}

let loadedBooks: GutendexBook[] | null = null;

function snapshotBooks(): GutendexBook[] {
  loadedBooks ??= JSON.parse(readFileSync(SNAPSHOT_FILE, "utf8")) as GutendexBook[];
  return loadedBooks;
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function matchesTopic(book: GutendexBook, topic: string): boolean {
  const needle = normalize(topic);
  return [...book.subjects, ...book.bookshelves].some((label) => normalize(label).includes(needle));
}

function matchesQuery(book: GutendexBook, words: string[]): boolean {
  const haystack = normalize([book.title, ...book.authors.map((author) => author.name)].join(" "));
  return words.every((word) => haystack.includes(word));
}

export function snapshotBook(id: number): GutendexBook | null {
  return snapshotBooks().find((book) => book.id === id) ?? null;
}

export function snapshotPopular(language: string, page: number, topic?: string): SnapshotPage | null {
  const matches = snapshotBooks()
    .filter((book) => book.languages.includes(language) && (!topic || matchesTopic(book, topic)))
    .sort((a, b) => b.download_count - a.download_count);
  const start = (page - 1) * PAGE_SIZE;
  const books = matches.slice(start, start + PAGE_SIZE);
  if (books.length === 0) return null;
  return { books, hasMore: matches.length > start + PAGE_SIZE };
}

export function snapshotSearch(query: string, limit: number): GutendexBook[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return snapshotBooks()
    .filter((book) => matchesQuery(book, words))
    .slice(0, limit);
}
