import { writeFile } from "node:fs/promises";
import { popularListUrl, type GutendexBook, type GutendexPage } from "../services/gutenberg.service.js";

const SNAPSHOT_FILE = new URL("../data/gutenberg-snapshot.json", import.meta.url);
const PAGES_BY_LANGUAGE: Record<string, number> = { pt: 2, en: 2 };
const KEPT_FORMATS = ["text/plain; charset=utf-8", "text/plain; charset=us-ascii", "image/jpeg"];
const SUMMARY_MAX = 2000;
const REQUEST_TIMEOUT_MS = 30000;

function compactBook(book: GutendexBook): GutendexBook {
  const formats: Record<string, string> = {};
  for (const type of KEPT_FORMATS) {
    const url = book.formats[type];
    if (url) formats[type] = url;
  }
  const summary = book.summaries?.[0]?.slice(0, SUMMARY_MAX);
  return {
    id: book.id,
    title: book.title,
    authors: book.authors.map(({ name, birth_year, death_year }) => ({ name, birth_year, death_year })),
    subjects: book.subjects,
    bookshelves: book.bookshelves,
    languages: book.languages,
    copyright: book.copyright,
    download_count: book.download_count,
    ...(summary ? { summaries: [summary] } : {}),
    formats,
  };
}

async function fetchPage(language: string, page: number): Promise<GutendexBook[]> {
  const url = popularListUrl(language, page);
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Gutendex respondeu ${response.status} para ${url}`);
  const body = (await response.json()) as GutendexPage;
  return body.results;
}

async function fetchLanguage(language: string, pages: number): Promise<GutendexBook[]> {
  const books: GutendexBook[] = [];
  for (let page = 1; page <= pages; page += 1) books.push(...(await fetchPage(language, page)));
  return books;
}

async function main() {
  const byId = new Map<number, GutendexBook>();
  for (const [language, pages] of Object.entries(PAGES_BY_LANGUAGE)) {
    for (const book of await fetchLanguage(language, pages)) byId.set(book.id, compactBook(book));
  }
  await writeFile(SNAPSHOT_FILE, `${JSON.stringify([...byId.values()], null, 1)}\n`);
  console.log(`Catálogo reserva atualizado com ${byId.size} livros.`);
}

await main();
