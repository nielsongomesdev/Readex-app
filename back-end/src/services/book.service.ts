import { BookRepository, type BookFields, type UpsertBookData } from "../repositories/book.repository.js";
import { AppError } from "../lib/errors.js";

const COVER_URL_REGEX = /^https:\/\/\S+$/;
const COVER_HOSTS = new Set(["books.google.com", "books.googleusercontent.com", "covers.openlibrary.org", "www.gutenberg.org"]);

function isAllowedCoverHost(url: string): boolean {
  try {
    return COVER_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

function cleanText(value: string | null | undefined, max: number): string | null {
  const text = value?.trim().replace(/\s+/g, " ") ?? "";
  return text ? text.slice(0, max) : null;
}

function cleanCategories(values: string[] | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values ?? []) {
    const category = value.trim().replace(/\s+/g, " ");
    const key = category.toLowerCase();
    if (!category || category.length > 60 || seen.has(key)) continue;
    seen.add(key);
    result.push(category);
    if (result.length === 5) break;
  }
  return result;
}

export function toBookFields(data: UpsertBookData): BookFields {
  const title = cleanText(data.title, 300);
  const author = cleanText(data.author, 200);
  if (!title || !author) {
    throw new AppError("Título e autor são obrigatórios.");
  }

  const coverUrl = cleanText(data.coverUrl, 2048);
  if (coverUrl && (!COVER_URL_REGEX.test(coverUrl) || !isAllowedCoverHost(coverUrl))) {
    throw new AppError("A capa precisa ser uma URL https do Google Books, Open Library ou Project Gutenberg.");
  }

  const pageCount = data.pageCount && data.pageCount > 0 ? Math.floor(data.pageCount) : null;
  const publishedYear =
    data.publishedYear !== null && data.publishedYear !== undefined && data.publishedYear >= 0
      ? Math.floor(data.publishedYear)
      : null;

  return {
    title,
    author,
    description: data.description?.trim() ? data.description.trim().slice(0, 10000) : null,
    coverUrl,
    pageCount,
    publisher: cleanText(data.publisher, 200),
    publishedYear,
    categories: cleanCategories(data.categories),
  };
}

function hasValidCover(coverUrl: string | null): boolean {
  return Boolean(coverUrl && COVER_URL_REGEX.test(coverUrl));
}

export function missingFields(existing: BookFields, incoming: BookFields): Partial<BookFields> {
  const patch: Partial<BookFields> = {};
  if (!existing.description && incoming.description) patch.description = incoming.description;
  if (!hasValidCover(existing.coverUrl) && incoming.coverUrl) patch.coverUrl = incoming.coverUrl;
  if (!existing.pageCount && incoming.pageCount) patch.pageCount = incoming.pageCount;
  if (!existing.publisher && incoming.publisher) patch.publisher = incoming.publisher;
  if (!existing.publishedYear && incoming.publishedYear) patch.publishedYear = incoming.publishedYear;
  if (existing.categories.length === 0 && incoming.categories.length > 0) patch.categories = incoming.categories;
  return patch;
}

export class BookService {
  private bookRepository: BookRepository;

  constructor() {
    this.bookRepository = new BookRepository();
  }

  async upsertBook(data: UpsertBookData) {
    const fields = toBookFields(data);
    const id = data.id?.trim() || undefined;

    if (id) {
      const existing = await this.bookRepository.findById(id);
      if (existing) {
        const patch = missingFields(existing, fields);
        const book = Object.keys(patch).length ? await this.bookRepository.fillMissing(id, patch) : existing;
        return { book, created: false };
      }
    }

    const book = await this.bookRepository.create(id, fields);
    return { book, created: true };
  }

  async getAllBooks() {
    return this.bookRepository.findAll();
  }

  async getBookById(id: string) {
    const book = await this.bookRepository.findById(id);
    if (!book) {
      throw new AppError("Livro não encontrado.", 404);
    }
    return book;
  }

  async searchBooks(query: string) {
    const term = query.trim();
    if (!term) return [];
    return this.bookRepository.search(term);
  }
}
