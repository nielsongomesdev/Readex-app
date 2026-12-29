import { api } from './api'
import type { BookRecord } from './books'

export const SHELF_STATUSES = ['Quero Ler', 'Lendo', 'Lido'] as const
export type ShelfStatus = (typeof SHELF_STATUSES)[number]

export interface ShelfItem {
  id: string
  userId: string
  bookId: string
  status: ShelfStatus
  pagesRead: number
  finishedAt?: string | null
  createdAt: string
  updatedAt: string
  book: BookRecord
}

export interface ShelfBook {
  id: string
  title: string
  author: string
  cover: string
  status: ShelfStatus
  pagesRead: number
  pageCount: number | null
  progress: number
  categories: string[]
  finishedAt: string
  updatedAt: string
  createdAt: string
}

export function finishedDate(item: Pick<ShelfItem, 'finishedAt' | 'updatedAt'>): string {
  return item.finishedAt ?? item.updatedAt
}

export function computeProgress(pagesRead: number, pageCount: number | null | undefined, status?: ShelfStatus): number {
  if (status === 'Lido') return 100
  if (!pageCount || pageCount <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((pagesRead / pageCount) * 100)))
}

export function shelfItemToBook(item: ShelfItem): ShelfBook {
  const book = item.book
  const pageCount = book?.pageCount ?? null
  return {
    id: item.bookId,
    title: book?.title || 'Título desconhecido',
    author: book?.author || 'Autor desconhecido',
    cover: book?.coverUrl || '',
    status: item.status,
    pagesRead: item.pagesRead || 0,
    pageCount,
    progress: computeProgress(item.pagesRead || 0, pageCount, item.status),
    categories: book?.categories ?? [],
    finishedAt: finishedDate(item),
    updatedAt: item.updatedAt,
    createdAt: item.createdAt,
  }
}

export const shelfApi = {
  list: () => api.get<ShelfItem[]>('/shelf'),
  save: (payload: { bookId: string; status: ShelfStatus; pagesRead?: number }) => api.post<ShelfItem>('/shelf', payload),
  remove: (bookId: string) => api.delete(`/shelf/${encodeURIComponent(bookId)}`),
}
