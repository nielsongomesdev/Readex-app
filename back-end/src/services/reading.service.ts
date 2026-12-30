import { prisma } from "../lib/prisma.js";
import { AppError } from "../lib/errors.js";
import { BoundedCache } from "../lib/bounded-cache.js";
import { forgetCatalogVolume, getCatalogVolume } from "./catalog.service.js";
import { authorLastName, authorsMatch, titlesMatch } from "./ai/common.js";
import { FAMOUS_CLASSIC_IDS } from "./famous-classics.js";
import { snapshotBook } from "./gutenberg-snapshot.js";
import {
  displayAuthorName,
  downloadGutenbergText,
  getGutendexBook,
  gutenbergBookId,
  gutenbergCoverUrl,
  gutenbergPageUrl,
  cleanCategories,
  isLiterature,
  listPopularGutendex,
  listPopularSnapshot,
  paginateText,
  parseGutenbergId,
  searchGutendex,
  textFormatUrl,
  type GutendexBook,
  type PopularPage,
} from "./gutenberg.service.js";

export type ReadingKind = "full" | "sample" | "none";

export interface ReadingAvailability {
  kind: ReadingKind;
  full?: { provider: "gutenberg"; externalId: string; pageCount: number; title: string };
  sample?: { googleVolumeId: string | null; identifiers: string[]; webUrl: string };
  external: { openLibraryUrl?: string; gutenbergUrl?: string; googleBooksUrl?: string };
}

export interface ReadingTextPayload {
  bookId: string;
  title: string;
  pageCount: number;
  pages: string[];
}

export interface LibraryItem {
  id: string;
  title: string;
  author: string;
  coverUrl: string | null;
  downloads: number;
  categories: string[];
}

export interface FamousClassic extends LibraryItem {
  language: string;
}

export interface LibraryPage {
  items: LibraryItem[];
  page: number;
  hasMore: boolean;
  language: string;
}

interface StoredText {
  bookId: string;
  externalId: string;
  title: string;
  pageCount: number;
  pages: string[];
}

const OPEN_LIBRARY_ID = /^OL\d+W$/;
const LOOKUP_NONE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LIBRARY_TTL_MS = 24 * 60 * 60 * 1000;
const SNAPSHOT_LIBRARY_TTL_MS = 10 * 60 * 1000;
const SEARCH_LIMIT = 10;
const NO_TEXT_MESSAGE = "Este livro não tem texto disponível no Readex.";
const MAX_STORED_TEXTS = 60;
const MAX_LIBRARY_CACHE_ENTRIES = 200;
const PERMANENT_TEXT_FAILURES = [404, 413];

const libraryCache = new BoundedCache<LibraryPage>(MAX_LIBRARY_CACHE_ENTRIES);
const pendingDownloads = new Map<string, Promise<StoredText>>();

function isPublicDomain(book: GutendexBook): boolean {
  return book.copyright === false;
}

async function evictOldestTexts(keepBookId: string) {
  const excess = (await prisma.readingText.count()) - MAX_STORED_TEXTS;
  if (excess <= 0) return;

  const oldest = await prisma.readingText.findMany({
    where: { bookId: { not: keepBookId } },
    orderBy: { createdAt: "asc" },
    take: excess,
    select: { bookId: true },
  });
  const bookIds = oldest.map((row) => row.bookId);
  await prisma.$transaction([
    prisma.readingText.deleteMany({ where: { bookId: { in: bookIds } } }),
    prisma.readingLookup.deleteMany({ where: { bookId: { in: bookIds } } }),
  ]);
}

function storeText(bookId: string, book: GutendexBook): Promise<StoredText> {
  const pending = pendingDownloads.get(bookId);
  if (pending) return pending;

  const download = downloadAndStoreText(bookId, book).finally(() => pendingDownloads.delete(bookId));
  pendingDownloads.set(bookId, download);
  return download;
}

async function downloadAndStoreText(bookId: string, book: GutendexBook): Promise<StoredText> {
  const sourceUrl = textFormatUrl(book);
  if (!sourceUrl) throw new AppError(NO_TEXT_MESSAGE, 404);
  const pages = paginateText(await downloadGutenbergText(sourceUrl));
  if (pages.length === 0) throw new AppError(NO_TEXT_MESSAGE, 404);

  const title = book.title.replace(/\s+/g, " ").trim();
  await prisma.readingText.upsert({
    where: { bookId },
    update: { provider: "gutenberg", externalId: String(book.id), title, pageCount: pages.length, pages, sourceUrl },
    create: { bookId, provider: "gutenberg", externalId: String(book.id), title, pageCount: pages.length, pages, sourceUrl },
  });
  forgetCatalogVolume(bookId);
  await evictOldestTexts(bookId);
  return { bookId, externalId: String(book.id), title, pageCount: pages.length, pages };
}

async function findStoredText(bookId: string): Promise<StoredText | null> {
  const row = await prisma.readingText.findUnique({ where: { bookId } });
  if (!row) return null;
  const pages = Array.isArray(row.pages) ? row.pages.filter((page): page is string => typeof page === "string") : [];
  return { bookId, externalId: row.externalId, title: row.title, pageCount: row.pageCount, pages };
}

async function ensureGutenbergText(bookId: string, gutenbergId: number): Promise<StoredText> {
  const stored = await findStoredText(bookId);
  if (stored) return stored;
  const book = await getGutendexBook(gutenbergId);
  if (!book) throw new AppError("Livro não encontrado no acervo de domínio público.", 404);
  if (!isPublicDomain(book)) throw new AppError(NO_TEXT_MESSAGE, 404);
  return storeText(bookId, book);
}

async function bookIdentity(bookId: string): Promise<{ title: string; author: string } | null> {
  const book = await prisma.book.findUnique({ where: { id: bookId }, select: { title: true, author: true } });
  if (book) return book;
  try {
    const volume = await getCatalogVolume(bookId);
    return { title: volume.volumeInfo.title, author: volume.volumeInfo.authors?.[0] ?? "" };
  } catch {
    return null;
  }
}

function matchesIdentity(book: GutendexBook, title: string, author: string): boolean {
  if (!isPublicDomain(book) || !titlesMatch(book.title, title)) return false;
  const candidates = book.authors.map((entry) => displayAuthorName(entry.name));
  return author ? authorsMatch(author, candidates) : candidates.length === 0;
}

async function findGutenbergMatch(title: string, author: string): Promise<GutendexBook | null> {
  const query = [title, authorLastName(author)].filter(Boolean).join(" ");
  const matches = (await searchGutendex(query, SEARCH_LIMIT)).filter((book) => matchesIdentity(book, title, author));
  return matches.find((book) => book.languages.includes("pt")) ?? matches[0] ?? null;
}

async function saveLookup(bookId: string, kind: ReadingKind, externalId?: string) {
  const data = { kind, provider: externalId ? "gutenberg" : null, externalId: externalId ?? null, checkedAt: new Date() };
  await prisma.readingLookup.upsert({ where: { bookId }, update: data, create: { bookId, ...data } });
}

async function freshLookup(bookId: string) {
  const row = await prisma.readingLookup.findUnique({ where: { bookId } });
  if (!row) return null;
  if (row.kind === "full") return row;
  return Date.now() - row.checkedAt.getTime() < LOOKUP_NONE_TTL_MS ? row : null;
}

async function resolveStoredText(bookId: string): Promise<StoredText | null> {
  const cached = await freshLookup(bookId);
  if (cached) return cached.kind === "full" ? findStoredText(bookId) : null;

  const identity = await bookIdentity(bookId);
  if (!identity) return null;

  let match: GutendexBook | null;
  try {
    match = await findGutenbergMatch(identity.title, identity.author);
  } catch {
    return null;
  }

  if (!match) {
    await saveLookup(bookId, "none");
    return null;
  }
  const stored = await storeMatchedText(bookId, match);
  if (stored) await saveLookup(bookId, "full", stored.externalId);
  return stored;
}

async function storeMatchedText(bookId: string, match: GutendexBook): Promise<StoredText | null> {
  try {
    return await storeText(bookId, match);
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    if (PERMANENT_TEXT_FAILURES.includes(error.statusCode)) await saveLookup(bookId, "none");
    return null;
  }
}

function externalLinks(bookId: string, externalId?: string): ReadingAvailability["external"] {
  const links: ReadingAvailability["external"] = {};
  if (externalId) links.gutenbergUrl = gutenbergPageUrl(Number(externalId));
  if (OPEN_LIBRARY_ID.test(bookId)) links.openLibraryUrl = `https://openlibrary.org/works/${bookId}`;
  else if (!parseGutenbergId(bookId)) links.googleBooksUrl = `https://books.google.com/books?id=${encodeURIComponent(bookId)}`;
  return links;
}

function fullAvailability(bookId: string, text: StoredText): ReadingAvailability {
  return {
    kind: "full",
    full: { provider: "gutenberg", externalId: text.externalId, pageCount: text.pageCount, title: text.title },
    external: externalLinks(bookId, text.externalId),
  };
}

async function sampleIdentifiers(bookId: string): Promise<string[]> {
  try {
    const volume = await getCatalogVolume(bookId);
    return (volume.volumeInfo.industryIdentifiers ?? [])
      .filter((item) => item.type.startsWith("ISBN"))
      .map((item) => `ISBN:${item.identifier}`);
  } catch {
    return [];
  }
}

async function sampleAvailability(bookId: string): Promise<ReadingAvailability> {
  const isGoogleVolume = !OPEN_LIBRARY_ID.test(bookId);
  const identifiers = await sampleIdentifiers(bookId);
  if (!isGoogleVolume && identifiers.length === 0) return { kind: "none", external: externalLinks(bookId) };

  const firstIsbn = identifiers[0]?.replace("ISBN:", "");
  const webUrl = isGoogleVolume
    ? `https://books.google.com/books?id=${encodeURIComponent(bookId)}`
    : `https://books.google.com/books?vid=ISBN${firstIsbn}`;
  return {
    kind: "sample",
    sample: { googleVolumeId: isGoogleVolume ? bookId : null, identifiers, webUrl },
    external: externalLinks(bookId),
  };
}

async function fillMissingPageCount(bookId: string, pageCount: number) {
  if (!parseGutenbergId(bookId)) return;
  await prisma.book.updateMany({ where: { id: bookId, pageCount: null }, data: { pageCount } });
}

async function readableText(bookId: string): Promise<StoredText | null> {
  const gutenbergId = parseGutenbergId(bookId);
  return gutenbergId ? ensureGutenbergText(bookId, gutenbergId) : resolveStoredText(bookId);
}

export async function getReadingAvailability(bookId: string): Promise<ReadingAvailability> {
  const text = await readableText(bookId);
  if (!text) return sampleAvailability(bookId);

  await fillMissingPageCount(bookId, text.pageCount);
  return fullAvailability(bookId, text);
}

export async function getReadingText(bookId: string): Promise<ReadingTextPayload> {
  const gutenbergId = parseGutenbergId(bookId);
  const text = gutenbergId ? await ensureGutenbergText(bookId, gutenbergId) : await findStoredText(bookId);
  if (!text) throw new AppError(NO_TEXT_MESSAGE, 404);
  return { bookId, title: text.title, pageCount: text.pageCount, pages: text.pages };
}

function toLibraryItem(book: GutendexBook): LibraryItem {
  return {
    id: gutenbergBookId(book.id),
    title: book.title.replace(/\s+/g, " ").trim(),
    author: book.authors[0] ? displayAuthorName(book.authors[0].name) : "Autor desconhecido",
    coverUrl: gutenbergCoverUrl(book) ?? null,
    downloads: book.download_count,
    categories: cleanCategories(book.subjects),
  };
}

export function getFamousClassics(): FamousClassic[] {
  return FAMOUS_CLASSIC_IDS.flatMap((id) => {
    const book = snapshotBook(id);
    return book ? [{ ...toLibraryItem(book), language: book.languages[0] ?? "" }] : [];
  });
}

interface LibraryQuery {
  key: string;
  language: string;
  page: number;
  topic: string | undefined;
}

const libraryRefreshes = new Map<string, Promise<LibraryPage>>();

function storeLibraryPage({ key, language, page }: LibraryQuery, { books, hasMore, source }: PopularPage): LibraryPage {
  const value: LibraryPage = {
    items: books.filter((book) => isPublicDomain(book) && isLiterature(book)).map(toLibraryItem),
    page,
    hasMore,
    language,
  };
  libraryCache.set(key, value, source === "live" ? LIBRARY_TTL_MS : SNAPSHOT_LIBRARY_TTL_MS);
  return value;
}

function refreshLibrary(query: LibraryQuery): Promise<LibraryPage> {
  const running = libraryRefreshes.get(query.key);
  if (running) return running;

  const refresh = listPopularGutendex(query.language, query.page, query.topic)
    .then((popular) => storeLibraryPage(query, popular))
    .finally(() => libraryRefreshes.delete(query.key));
  libraryRefreshes.set(query.key, refresh);
  return refresh;
}

export async function getPublicDomainLibrary(language: string, page: number, topic?: string): Promise<LibraryPage> {
  const normalizedTopic = topic?.trim().toLowerCase() || undefined;
  const key = `${language}:${page}:${normalizedTopic ?? ""}`;
  const cached = libraryCache.get(key);
  if (cached) return cached;

  const query: LibraryQuery = { key, language, page, topic: normalizedTopic };
  const refresh = refreshLibrary(query);
  const snapshot = listPopularSnapshot(language, page, normalizedTopic);
  if (!snapshot) return refresh;

  refresh.catch(() => undefined);
  return storeLibraryPage(query, snapshot);
}
