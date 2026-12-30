import { vi } from 'vitest'
import { offlineBookStore, type OfflineBook } from '@/lib/offlineBooks'
import type { BookSummary } from '@/services/books'
import type { ReadingAvailability, ReadingText } from '@/services/reading'

export const OFFLINE_PAGE_COUNT = 10

export const offlineSummary = (id: string, title = 'Dom Casmurro'): BookSummary => ({
  id,
  title,
  author: 'Machado de Assis',
  cover: '',
  pageCount: OFFLINE_PAGE_COUNT,
  categories: [],
  rating: null,
  ratingsCount: null,
  publisher: '',
  publishedYear: null,
  description: '',
})

export const offlineText = (bookId: string, title = 'Dom Casmurro'): ReadingText => ({
  bookId,
  title,
  pageCount: OFFLINE_PAGE_COUNT,
  pages: Array.from({ length: OFFLINE_PAGE_COUNT }, (_, index) => `Página ${index + 1}`),
})

export const offlineAvailability = (title = 'Dom Casmurro'): ReadingAvailability => ({
  kind: 'full',
  full: { provider: 'gutenberg', externalId: '1', pageCount: OFFLINE_PAGE_COUNT, title },
  external: {},
})

export const offlineRecord = (userId: string, bookId: string, savedAt = '2026-12-30T10:00:00.000Z', title = 'Dom Casmurro'): OfflineBook => ({
  userId,
  bookId,
  book: offlineSummary(bookId, title),
  text: offlineText(bookId, title),
  availability: offlineAvailability(title),
  savedAt,
})

export function useMemoryOfflineStore() {
  const records = new Map<string, OfflineBook>()
  const key = (userId: string, bookId: string) => `${userId}:${bookId}`

  vi.spyOn(offlineBookStore, 'put').mockImplementation(async (record) => {
    records.set(key(record.userId, record.bookId), record)
  })
  vi.spyOn(offlineBookStore, 'get').mockImplementation(async (userId, bookId) => records.get(key(userId, bookId)) ?? null)
  vi.spyOn(offlineBookStore, 'list').mockImplementation(async (userId) => [...records.values()].filter((record) => record.userId === userId))
  vi.spyOn(offlineBookStore, 'remove').mockImplementation(async (userId, bookId) => {
    records.delete(key(userId, bookId))
  })
  vi.spyOn(offlineBookStore, 'clear').mockImplementation(async (userId) => {
    const owned = [...records.values()].filter((record) => record.userId === userId)
    owned.forEach((record) => records.delete(key(userId, record.bookId)))
  })

  vi.spyOn(offlineBookStore, 'clearOthers').mockImplementation(async (userId) => {
    const fromOthers = [...records.values()].filter((record) => record.userId !== userId)
    fromOthers.forEach((record) => records.delete(key(record.userId, record.bookId)))
  })

  return records
}
