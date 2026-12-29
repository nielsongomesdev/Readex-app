import { AppError } from "../lib/errors.js";
import type { Volume } from "./catalog.service.js";
import { OutageGuard } from "../lib/outage-guard.js";
import { snapshotBook, snapshotPopular, snapshotSearch } from "./gutenberg-snapshot.js";

export const GUTENBERG_ID = /^PG(\d{1,8})$/;
const GUTENDEX_BASE = "https://gutendex.com/books";
const GUTENBERG_HOST = "https://www.gutenberg.org/";
const REQUEST_TIMEOUT_MS = 15000;
const MAX_TEXT_BYTES = 3 * 1024 * 1024;
const PAGE_TARGET_CHARS = 1600;
const PARAGRAPH_SPLIT_CHARS = 2400;
const DESCRIPTION_MAX = 2000;
const MAX_CATEGORIES = 3;
const UNAVAILABLE_MESSAGE = "O acervo de domínio público está indisponível no momento. Tente novamente em instantes.";

const LITERATURE_PATTERN =
  /fiction|novel|stories|short stories|poetry|poesia|drama|romance|literature|contos|teatro|fantasy|science fiction|adventure|mystery|horror|humor|fairy tales|legends/i;
const NON_LITERATURE_PATTERN = /dictionar|bible|grammar|textbook|manual|catalog|periodical|magazine/i;
const GENERIC_CATEGORY = /^fiction$/i;

const START_MARKERS = [/^\*{3}\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*$/im, /^\*END\*THE SMALL PRINT.*$/im];
const END_MARKERS = [/^\*{3}\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*$/im, /^End of (?:the )?Project Gutenberg.*$/im];

export interface GutendexAuthor {
  name: string;
  birth_year: number | null;
  death_year: number | null;
}

export interface GutendexBook {
  id: number;
  title: string;
  authors: GutendexAuthor[];
  subjects: string[];
  bookshelves: string[];
  languages: string[];
  copyright: boolean | null;
  download_count: number;
  summaries?: string[];
  formats: Record<string, string>;
}

export interface GutendexPage {
  count: number;
  next: string | null;
  results: GutendexBook[];
}

export type CatalogSource = "live" | "snapshot";

export interface PopularPage {
  books: GutendexBook[];
  hasMore: boolean;
  source: CatalogSource;
}

export function parseGutenbergId(bookId: string): number | null {
  const match = GUTENBERG_ID.exec(bookId);
  return match ? Number(match[1]) : null;
}

export function gutenbergBookId(id: number): string {
  return `PG${id}`;
}

export function gutenbergPageUrl(id: number): string {
  return `${GUTENBERG_HOST}ebooks/${id}`;
}

export function displayAuthorName(name: string): string {
  const [last, first] = name.split(",").map((part) => part.trim());
  return first ? `${first} ${last}` : name.trim();
}

function unavailable(): AppError {
  return new AppError(UNAVAILABLE_MESSAGE, 503);
}

const GUTENDEX_TIMEOUT_MS = 8000;
const GUTENDEX_PAUSE_AFTER_FAILURE_MS = 5 * 60 * 1000;
const gutendexOutage = new OutageGuard(GUTENDEX_PAUSE_AFTER_FAILURE_MS);

async function fetchWithTimeout(url: string, timeout = REQUEST_TIMEOUT_MS): Promise<Response> {
  try {
    return await fetch(url, {
      headers: { Accept: "application/json, text/plain", "User-Agent": "Readex/1.0 (readex-app)" },
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw unavailable();
  }
}

async function requestGutendex(url: string): Promise<Response> {
  if (gutendexOutage.isPaused) throw unavailable();
  try {
    return await fetchWithTimeout(url, GUTENDEX_TIMEOUT_MS);
  } catch (error) {
    gutendexOutage.pause();
    throw error;
  }
}

async function fetchGutendex<T>(url: string): Promise<T | null> {
  const response = await requestGutendex(url);
  if (response.status === 404) return null;
  if (!response.ok) throw unavailable();
  try {
    return JSON.parse(await response.text()) as T;
  } catch {
    throw unavailable();
  }
}

function gutendexUrl(params: Record<string, string>): string {
  const query = new URLSearchParams(params);
  return `${GUTENDEX_BASE}/?${query.toString()}`;
}

export function popularListUrl(language: string, page: number, topic?: string): string {
  const params: Record<string, string> = { languages: language };
  if (topic) params.topic = topic;
  if (page > 1) params.page = String(page);
  return gutendexUrl(params);
}

export async function searchGutendex(query: string, limit = 10): Promise<GutendexBook[]> {
  try {
    const page = await fetchGutendex<GutendexPage>(gutendexUrl({ search: query }));
    return (page?.results ?? []).slice(0, limit);
  } catch (error) {
    const matches = snapshotSearch(query, limit);
    if (matches.length === 0) throw error;
    return matches;
  }
}

const KNOWN_BOOKS_LIMIT = 2000;
const knownBooks = new Map<number, GutendexBook>();

function rememberBooks(books: GutendexBook[]) {
  for (const book of books) {
    if (knownBooks.size >= KNOWN_BOOKS_LIMIT) {
      const oldest = knownBooks.keys().next().value;
      if (oldest !== undefined) knownBooks.delete(oldest);
    }
    knownBooks.set(book.id, book);
  }
}

export async function getGutendexBook(id: number): Promise<GutendexBook | null> {
  const known = knownBooks.get(id) ?? snapshotBook(id);
  if (known) return known;
  const book = await fetchGutendex<GutendexBook>(`${GUTENDEX_BASE}/${id}/`);
  if (book) rememberBooks([book]);
  return book;
}

export async function listPopularGutendex(language: string, page: number, topic?: string): Promise<PopularPage> {
  try {
    const result = await fetchGutendex<GutendexPage>(popularListUrl(language, page, topic));
    const books = result?.results ?? [];
    rememberBooks(books);
    return { books, hasMore: Boolean(result?.next), source: "live" };
  } catch (error) {
    const fallback = listPopularSnapshot(language, page, topic);
    if (!fallback) throw error;
    return fallback;
  }
}

export function listPopularSnapshot(language: string, page: number, topic?: string): PopularPage | null {
  const snapshot = snapshotPopular(language, page, topic);
  return snapshot ? { ...snapshot, source: "snapshot" } : null;
}

export function textFormatUrl(book: GutendexBook): string | null {
  const preferred = book.formats["text/plain; charset=utf-8"];
  const fallback = Object.entries(book.formats).find(([type]) => type.startsWith("text/plain"))?.[1];
  const url = preferred ?? fallback;
  return url && url.startsWith(GUTENBERG_HOST) ? url : null;
}

export async function downloadGutenbergText(url: string): Promise<string> {
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw unavailable();
  const declaredSize = Number(response.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_TEXT_BYTES) throw new AppError("Este livro é grande demais para leitura no app.", 413);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_TEXT_BYTES) throw new AppError("Este livro é grande demais para leitura no app.", 413);
  return new TextDecoder("utf-8").decode(buffer);
}

function firstMarkerEnd(text: string, patterns: RegExp[]): number {
  let position = -1;
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match && (position === -1 || match.index < position)) position = match.index + match[0].length;
  }
  return position;
}

function firstMarkerStart(text: string, patterns: RegExp[]): number {
  let position = -1;
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match && (position === -1 || match.index < position)) position = match.index;
  }
  return position;
}

export function stripGutenbergBoilerplate(raw: string): string {
  const text = raw.replace(/\r\n?/g, "\n");
  const start = firstMarkerEnd(text, START_MARKERS);
  const end = firstMarkerStart(text, END_MARKERS);
  const from = start === -1 ? 0 : start;
  const to = end === -1 || end < from ? text.length : end;
  return text.slice(from, to).trim();
}

export function normalizeParagraphs(text: string): string[] {
  return text
    .split(/\n[ \t]*\n+/)
    .map((paragraph) => paragraph.replace(/\s*\n\s*/g, " ").replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
}

function splitLongParagraph(paragraph: string, limit: number): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const sentence of paragraph.split(/(?<=[.!?…»"”])\s+/)) {
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > limit && current) {
      pieces.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

export function paginateParagraphs(
  paragraphs: string[],
  target = PAGE_TARGET_CHARS,
  splitLimit = PARAGRAPH_SPLIT_CHARS
): string[] {
  const pages: string[] = [];
  let current: string[] = [];
  let length = 0;

  const flush = () => {
    if (current.length) pages.push(current.join("\n\n"));
    current = [];
    length = 0;
  };

  const units = paragraphs.flatMap((paragraph) =>
    paragraph.length > splitLimit ? splitLongParagraph(paragraph, target) : [paragraph]
  );

  for (const unit of units) {
    if (length > 0 && length + unit.length > target) flush();
    current.push(unit);
    length += unit.length + 2;
  }
  flush();
  return pages;
}

export function paginateText(raw: string): string[] {
  return paginateParagraphs(normalizeParagraphs(stripGutenbergBoilerplate(raw)));
}

export function isLiterature(book: Pick<GutendexBook, "subjects" | "bookshelves">): boolean {
  const labels = [...book.subjects, ...book.bookshelves].join(" | ");
  if (NON_LITERATURE_PATTERN.test(labels)) return false;
  return LITERATURE_PATTERN.test(labels);
}

export function cleanCategories(subjects: string[]): string[] {
  const seen = new Set<string>();
  const categories: string[] = [];
  for (const subject of subjects) {
    const category = (subject.split(" -- ")[0] ?? "").replace(/\s+/g, " ").trim();
    const key = category.toLowerCase();
    if (!category || category.length > 40 || seen.has(key)) continue;
    seen.add(key);
    categories.push(category);
  }
  const specific = categories.filter((category) => !GENERIC_CATEGORY.test(category));
  return (specific.length ? specific : categories).slice(0, MAX_CATEGORIES);
}

export function gutenbergCoverUrl(book: GutendexBook): string | undefined {
  const cover = book.formats["image/jpeg"];
  return cover && cover.startsWith("https://") ? cover : undefined;
}

function gutenbergDescription(book: GutendexBook): string | undefined {
  const summary = book.summaries?.[0]
    ?.replace(/\(This is an automatically generated summary\.\)/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return summary ? summary.slice(0, DESCRIPTION_MAX) : undefined;
}

export function gutenbergVolume(book: GutendexBook): Volume {
  const authors = book.authors.map((author) => displayAuthorName(author.name)).filter(Boolean);
  const description = gutenbergDescription(book);
  const categories = cleanCategories(book.subjects);
  const cover = gutenbergCoverUrl(book);
  return {
    id: gutenbergBookId(book.id),
    source: "gutenberg",
    volumeInfo: {
      title: book.title.replace(/\s+/g, " ").trim(),
      ...(authors.length ? { authors } : {}),
      ...(description ? { description } : {}),
      ...(categories.length ? { categories } : {}),
      ...(cover ? { imageLinks: { thumbnail: cover } } : {}),
    },
  };
}
