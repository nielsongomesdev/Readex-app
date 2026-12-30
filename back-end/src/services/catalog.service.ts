import { prisma } from "../lib/prisma.js";
import { env } from "../lib/env.js";
import { AppError } from "../lib/errors.js";
import { getGutendexBook, gutenbergVolume, parseGutenbergId } from "./gutenberg.service.js";

export interface VolumeInfo {
  title: string;
  authors?: string[];
  description?: string;
  publisher?: string;
  publishedDate?: string;
  pageCount?: number;
  categories?: string[];
  averageRating?: number;
  ratingsCount?: number;
  imageLinks?: { thumbnail?: string };
  industryIdentifiers?: { type: string; identifier: string }[];
}

export interface Volume {
  id: string;
  source: "google" | "openlibrary" | "local" | "gutenberg";
  volumeInfo: VolumeInfo;
}

export interface VolumeList {
  totalItems: number;
  items: Volume[];
}

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const SEARCH_TTL_MS = 60 * 60 * 1000;
const VOLUME_TTL_MS = 24 * 60 * 60 * 1000;
const FALLBACK_VOLUME_TTL_MS = 10 * 60 * 1000;
const GOOGLE_BACKOFF_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;
const MAX_CACHE_ENTRIES = 500;
const OPEN_LIBRARY_ID = /^OL\d+W$/;

const cache = new Map<string, CacheEntry<unknown>>();
let googleBlockedUntil = 0;

function readCache<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

function writeCache<T>(key: string, value: T, ttl: number) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + ttl, value });
}

class UpstreamError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Upstream respondeu ${status}`);
    this.status = status;
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "Readex/1.0 (readex-app)" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new UpstreamError(response.status);
  return (await response.json()) as T;
}

function httpsImage(url?: string): string | undefined {
  return url ? url.replace(/^http:\/\//, "https://") : undefined;
}

interface GoogleVolumeRaw {
  id: string;
  volumeInfo?: VolumeInfo & { imageLinks?: { thumbnail?: string; smallThumbnail?: string } };
}

function fromGoogle(raw: GoogleVolumeRaw): Volume {
  const info = raw.volumeInfo ?? { title: "Título desconhecido" };
  const thumbnail = httpsImage(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail);
  return {
    id: raw.id,
    source: "google",
    volumeInfo: { ...info, ...(thumbnail ? { imageLinks: { thumbnail } } : {}) },
  };
}

function googleAvailable(): boolean {
  return Date.now() >= googleBlockedUntil;
}

function markGoogleFailure(error: unknown) {
  if (error instanceof UpstreamError && (error.status === 429 || error.status === 403)) {
    googleBlockedUntil = Date.now() + GOOGLE_BACKOFF_MS;
  }
}

function googleUrl(path: string, params: Record<string, string>): string {
  const query = new URLSearchParams(params);
  if (env.googleBooksApiKey) query.set("key", env.googleBooksApiKey);
  return `https://www.googleapis.com/books/v1/${path}?${query.toString()}`;
}

interface OpenLibraryDoc {
  key: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
  number_of_pages_median?: number;
  subject?: string[];
  publisher?: string[];
  ratings_average?: number;
  ratings_count?: number;
  isbn?: string[];
}

const OPEN_LIBRARY_FIELDS =
  "key,title,author_name,cover_i,first_publish_year,number_of_pages_median,subject,publisher,ratings_average,ratings_count,isbn";
const MAX_IDENTIFIERS = 6;

function isbnIdentifiers(isbns: string[] | undefined): VolumeInfo["industryIdentifiers"] {
  const seen = new Set<string>();
  const result: { type: string; identifier: string }[] = [];
  for (const raw of isbns ?? []) {
    const isbn = raw.replace(/[^0-9Xx]/g, "").toUpperCase();
    if (!(isbn.length === 10 || isbn.length === 13) || seen.has(isbn)) continue;
    seen.add(isbn);
    result.push({ type: isbn.length === 13 ? "ISBN_13" : "ISBN_10", identifier: isbn });
    if (result.length === MAX_IDENTIFIERS) break;
  }
  return result.length ? result : undefined;
}

function fromOpenLibrary(doc: OpenLibraryDoc, description?: string): Volume {
  const id = doc.key.replace("/works/", "");
  const info: VolumeInfo = { title: doc.title ?? "Título desconhecido" };
  if (doc.author_name?.length) info.authors = doc.author_name.slice(0, 3);
  if (description) info.description = description;
  if (doc.publisher?.length) info.publisher = doc.publisher[0]!.trim();
  if (doc.first_publish_year) info.publishedDate = String(doc.first_publish_year);
  if (doc.number_of_pages_median) info.pageCount = doc.number_of_pages_median;
  const subjects = (doc.subject ?? []).filter(
    (subject) =>
      subject.length <= 30 &&
      !/[:=]/.test(subject) &&
      !/bestseller|award|reviewed|new york times|accessible book|protected daisy|in library|lending library|reading level|open library/i.test(subject)
  );
  if (subjects.length) info.categories = subjects.slice(0, 3);
  if (doc.ratings_average) info.averageRating = Math.round(doc.ratings_average * 10) / 10;
  if (doc.ratings_count) info.ratingsCount = doc.ratings_count;
  if (doc.cover_i) info.imageLinks = { thumbnail: `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` };
  const identifiers = isbnIdentifiers(doc.isbn);
  if (identifiers) info.industryIdentifiers = identifiers;
  return { id, source: "openlibrary", volumeInfo: info };
}

export function openLibraryParams(query: string): URLSearchParams {
  const params = new URLSearchParams({ fields: OPEN_LIBRARY_FIELDS });
  const title = query.match(/intitle:("[^"]+"|\S+)/)?.[1]?.replace(/"/g, "");
  const author = query.match(/inauthor:("[^"]+"|\S+)/)?.[1]?.replace(/"/g, "");
  const subject = query.match(/subject:("[^"]+"|\S+)/)?.[1]?.replace(/"/g, "");
  const rest = query.replace(/(intitle|inauthor|subject):("[^"]+"|\S+)/g, "").trim();
  const terms = [title, author, rest].filter(Boolean).join(" ").trim();

  if (subject) params.set("subject", subject);
  if (terms || !subject) params.set("q", terms || query);
  return params;
}

async function searchOpenLibrary(query: string, maxResults: number): Promise<VolumeList> {
  const params = openLibraryParams(query);
  params.set("limit", String(maxResults));
  const data = await fetchJson<{ numFound: number; docs: OpenLibraryDoc[] }>(
    `https://openlibrary.org/search.json?${params.toString()}`
  );
  return { totalItems: data.numFound, items: data.docs.map((doc) => fromOpenLibrary(doc)) };
}

async function getOpenLibraryWork(workId: string): Promise<Volume> {
  const [search, work] = await Promise.all([
    fetchJson<{ docs: OpenLibraryDoc[] }>(
      `https://openlibrary.org/search.json?q=key:/works/${workId}&fields=${OPEN_LIBRARY_FIELDS}`
    ),
    fetchJson<{ description?: string | { value?: string } }>(`https://openlibrary.org/works/${workId}.json`).catch(
      () => ({}) as { description?: string | { value?: string } }
    ),
  ]);
  const doc = search.docs[0];
  if (!doc) throw new AppError("Livro não encontrado no catálogo.", 404);
  const description = typeof work.description === "string" ? work.description : work.description?.value;
  return fromOpenLibrary(doc, description?.split(/\r?\n-{3,}/)[0]?.trim());
}

async function volumeFromDatabase(id: string): Promise<Volume | null> {
  const book = await prisma.book.findUnique({ where: { id } });
  if (!book) return null;

  const info: VolumeInfo = { title: book.title, authors: [book.author] };
  if (book.description) info.description = book.description;
  if (book.coverUrl?.startsWith("https://")) info.imageLinks = { thumbnail: book.coverUrl };

  try {
    const authorKey = book.author.toLowerCase().split(/\s+/).pop() ?? "";
    const candidates = (await searchOpenLibrary(`${book.title} ${book.author}`, 5)).items;
    const match = candidates.find((candidate) =>
      (candidate.volumeInfo.authors ?? []).some((name) => name.toLowerCase().includes(authorKey))
    );
    if (match) {
      const extra = match.volumeInfo;
      if (extra.pageCount) info.pageCount = extra.pageCount;
      if (extra.publisher) info.publisher = extra.publisher;
      if (extra.publishedDate) info.publishedDate = extra.publishedDate;
      if (extra.categories) info.categories = extra.categories;
      if (extra.averageRating) info.averageRating = extra.averageRating;
      if (extra.ratingsCount) info.ratingsCount = extra.ratingsCount;
      if (!info.imageLinks && extra.imageLinks) info.imageLinks = extra.imageLinks;
    }
  } catch {
    return { id, source: "local", volumeInfo: info };
  }

  return { id, source: "local", volumeInfo: info };
}

export async function searchCatalog(query: string, maxResults = 20): Promise<VolumeList> {
  const term = query.trim();
  if (!term) return { totalItems: 0, items: [] };

  const limit = Math.min(Math.max(maxResults, 1), 40);
  const cacheKey = `search:${term.toLowerCase()}:${limit}`;
  const cached = readCache<VolumeList>(cacheKey);
  if (cached) return cached;

  let result: VolumeList | null = null;

  if (googleAvailable()) {
    try {
      const data = await fetchJson<{ totalItems?: number; items?: GoogleVolumeRaw[] }>(
        googleUrl("volumes", { q: term, maxResults: String(limit), printType: "books" })
      );
      result = { totalItems: data.totalItems ?? 0, items: (data.items ?? []).map(fromGoogle) };
    } catch (error) {
      markGoogleFailure(error);
    }
  }

  if (!result || result.items.length === 0) {
    try {
      const fallback = await searchOpenLibrary(term, limit);
      if (!result || fallback.items.length > 0) result = fallback;
    } catch {
      if (!result) {
        throw new AppError("O catálogo de livros está indisponível no momento. Tente novamente em instantes.", 503);
      }
    }
  }

  writeCache(cacheKey, result, SEARCH_TTL_MS);
  return result;
}

async function storedGutenbergVolume(id: string): Promise<Volume | null> {
  const [book, text] = await Promise.all([
    prisma.book.findUnique({ where: { id } }),
    prisma.readingText.findUnique({ where: { bookId: id }, select: { title: true, pageCount: true } }),
  ]);
  if (!book && !text) return null;

  const info: VolumeInfo = { title: book?.title ?? text?.title ?? "Título desconhecido" };
  if (book?.author) info.authors = [book.author];
  if (book?.description) info.description = book.description;
  if (book?.coverUrl?.startsWith("https://")) info.imageLinks = { thumbnail: book.coverUrl };
  if (book?.categories.length) info.categories = book.categories;
  if (book?.publishedYear) info.publishedDate = String(book.publishedYear);
  const pageCount = text?.pageCount ?? book?.pageCount;
  if (pageCount) info.pageCount = pageCount;
  return book ? { id, source: "gutenberg", volumeInfo: info } : null;
}

async function volumeFromGutenberg(id: string, gutenbergId: number): Promise<Volume> {
  const stored = await storedGutenbergVolume(id);
  if (stored) return stored;

  const book = await getGutendexBook(gutenbergId);
  if (!book) throw new AppError("Livro não encontrado no acervo de domínio público.", 404);
  const volume = gutenbergVolume(book);
  const text = await prisma.readingText.findUnique({ where: { bookId: id }, select: { pageCount: true } });
  if (text) volume.volumeInfo.pageCount = text.pageCount;
  return volume;
}

const volumeCacheKey = (id: string) => `volume:${id}`;

export function volumeCacheTtl(volume: Pick<Volume, "source">): number {
  return volume.source === "local" ? FALLBACK_VOLUME_TTL_MS : VOLUME_TTL_MS;
}

export function forgetCatalogVolume(id: string) {
  cache.delete(volumeCacheKey(id));
}

export async function getCatalogVolume(id: string): Promise<Volume> {
  const cacheKey = volumeCacheKey(id);
  const cached = readCache<Volume>(cacheKey);
  if (cached) return cached;

  let volume: Volume | null = null;
  const gutenbergId = parseGutenbergId(id);

  if (gutenbergId) {
    volume = await volumeFromGutenberg(id, gutenbergId);
  } else if (OPEN_LIBRARY_ID.test(id)) {
    try {
      volume = await getOpenLibraryWork(id);
    } catch (error) {
      if (error instanceof AppError) throw error;
      volume = await volumeFromDatabase(id);
    }
  } else {
    if (googleAvailable()) {
      try {
        volume = fromGoogle(await fetchJson<GoogleVolumeRaw>(googleUrl(`volumes/${encodeURIComponent(id)}`, {})));
      } catch (error) {
        markGoogleFailure(error);
        if (error instanceof UpstreamError && error.status === 404) {
          volume = await volumeFromDatabase(id);
          if (!volume) throw new AppError("Livro não encontrado no catálogo.", 404);
        }
      }
    }
    if (!volume) volume = await volumeFromDatabase(id);
  }

  if (!volume) {
    throw new AppError("Não foi possível carregar este livro agora. Tente novamente em instantes.", 503);
  }

  writeCache(cacheKey, volume, volumeCacheTtl(volume));
  return volume;
}
