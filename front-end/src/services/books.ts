import { api } from './api'

export interface VolumeInfo {
  title: string
  authors?: string[]
  description?: string
  publisher?: string
  publishedDate?: string
  pageCount?: number
  categories?: string[]
  averageRating?: number
  ratingsCount?: number
  imageLinks?: { thumbnail?: string }
}

export interface CatalogVolume {
  id: string
  source: 'google' | 'openlibrary' | 'local'
  volumeInfo: VolumeInfo
}

export interface CatalogSearchResult {
  totalItems: number
  items: CatalogVolume[]
}

export interface BookRecord {
  id: string
  title: string
  author: string
  description: string | null
  coverUrl: string | null
  pageCount?: number | null
  publisher?: string | null
  publishedYear?: number | null
  categories?: string[]
  createdAt?: string
  updatedAt?: string
}

export interface BookPayload {
  id: string
  title: string
  author: string
  description?: string | null
  coverUrl?: string | null
  pageCount?: number
  publisher?: string
  publishedYear?: number
  categories?: string[]
}

export interface BookSummary {
  id: string
  title: string
  author: string
  cover: string
  pageCount: number | null
  categories: string[]
  rating: number | null
  ratingsCount: number | null
  publisher: string
  publishedYear: number | null
  description: string
}

const LINE_BREAK_TAGS = /<br\s*\/?>|<\/p>/gi

export function stripHtml(value: string): string {
  return value
    .replace(LINE_BREAK_TAGS, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+\n/g, '\n')
    .trim()
}

export function volumeToSummary(volume: CatalogVolume): BookSummary {
  const info = volume.volumeInfo || { title: 'Título desconhecido' }
  const year = info.publishedDate ? Number.parseInt(info.publishedDate.slice(0, 4), 10) : Number.NaN
  return {
    id: volume.id,
    title: info.title || 'Título desconhecido',
    author: info.authors?.[0] || 'Autor desconhecido',
    cover: info.imageLinks?.thumbnail || '',
    pageCount: info.pageCount && info.pageCount > 0 ? info.pageCount : null,
    categories: (info.categories ?? []).filter(Boolean).slice(0, 5),
    rating: typeof info.averageRating === 'number' ? info.averageRating : null,
    ratingsCount: typeof info.ratingsCount === 'number' ? info.ratingsCount : null,
    publisher: info.publisher || '',
    publishedYear: Number.isFinite(year) ? year : null,
    description: info.description ? stripHtml(info.description) : '',
  }
}

export function summaryToPayload(summary: BookSummary): BookPayload {
  const payload: BookPayload = {
    id: summary.id,
    title: summary.title,
    author: summary.author,
    description: summary.description || null,
    coverUrl: summary.cover && summary.cover.startsWith('https://') ? summary.cover : null,
  }
  if (summary.pageCount) payload.pageCount = summary.pageCount
  if (summary.publisher) payload.publisher = summary.publisher
  if (summary.publishedYear) payload.publishedYear = summary.publishedYear
  if (summary.categories.length) payload.categories = summary.categories
  return payload
}

export function recordToSummary(book: BookRecord): BookSummary {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    cover: book.coverUrl || '',
    pageCount: book.pageCount ?? null,
    categories: book.categories ?? [],
    rating: null,
    ratingsCount: null,
    publisher: book.publisher || '',
    publishedYear: book.publishedYear ?? null,
    description: book.description || '',
  }
}

export const catalogApi = {
  search: (query: string, maxResults?: number) =>
    api.get<CatalogSearchResult>('/catalog/search', {
      params: { q: query, ...(maxResults !== undefined ? { maxResults } : {}) },
    }),
  getVolume: (volumeId: string) => api.get<CatalogVolume>(`/catalog/volumes/${encodeURIComponent(volumeId)}`),
}

export const booksApi = {
  list: () => api.get<BookRecord[]>('/books'),
  get: (id: string) => api.get<BookRecord>(`/books/${encodeURIComponent(id)}`),
  register: (payload: BookPayload) => api.post<BookRecord>('/books', payload),
}
