import type { BookPayload } from '@/services/books'
import type { ShelfStatus } from '@/services/shelf'

const PREFIX = 'readex-pending-progress:'

export interface PendingProgress {
  bookId: string
  status: ShelfStatus
  pagesRead: number
  book: BookPayload
  updatedAt: string
}

const storageKey = (userId: string) => `${PREFIX}${userId}`

export function readPendingProgress(userId: string): PendingProgress[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]')
    return Array.isArray(stored) ? (stored as PendingProgress[]) : []
  } catch {
    return []
  }
}

function writePendingProgress(userId: string, entries: PendingProgress[]) {
  try {
    if (entries.length === 0) localStorage.removeItem(storageKey(userId))
    else localStorage.setItem(storageKey(userId), JSON.stringify(entries))
  } catch {
    return
  }
}

export function findPendingProgress(userId: string, bookId: string): PendingProgress | null {
  return readPendingProgress(userId).find((entry) => entry.bookId === bookId) ?? null
}

export function storePendingProgress(userId: string, entry: PendingProgress) {
  const others = readPendingProgress(userId).filter((stored) => stored.bookId !== entry.bookId)
  writePendingProgress(userId, [...others, entry])
}

export function removePendingProgress(userId: string, bookId: string) {
  writePendingProgress(
    userId,
    readPendingProgress(userId).filter((entry) => entry.bookId !== bookId),
  )
}

export function clearPendingProgress(userId: string) {
  writePendingProgress(userId, [])
}

export function clearOtherPendingProgress(userId: string) {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX) && key !== storageKey(userId))
      .forEach((key) => localStorage.removeItem(key))
  } catch {
    return
  }
}
