import { ref } from 'vue'
import { offlineBookStore, type OfflineBook } from '@/lib/offlineBooks'
import { settleWithin } from '@/lib/settleWithin'
import { userId } from '@/store/userStore'
import type { BookSummary } from './books'
import type { ReadingAvailability, ReadingText } from './reading'
import type { ConfirmOptions } from '@/composables/useConfirm'
import mascotAlert from '@/assets/images/mascote-4.png'

export interface OfflineDownload {
  book: BookSummary
  text: ReadingText
  availability: ReadingAvailability
}

export const offlineBooks = ref<OfflineBook[]>([])

const DEVICE_LOOKUP_LIMIT_MS = 3000

const plainCopy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

const byMostRecent = (first: OfflineBook, second: OfflineBook) => second.savedAt.localeCompare(first.savedAt)

function requestPersistentStorage() {
  navigator.storage?.persist?.().catch(() => undefined)
}

export async function refreshOfflineBooks(): Promise<void> {
  try {
    offlineBooks.value = (await offlineBookStore.list(userId.value)).sort(byMostRecent)
  } catch {
    offlineBooks.value = []
  }
}

export async function findOfflineBook(bookId: string): Promise<OfflineBook | null> {
  try {
    return await settleWithin(offlineBookStore.get(userId.value, bookId), DEVICE_LOOKUP_LIMIT_MS, null)
  } catch {
    return null
  }
}

export async function downloadBook(download: OfflineDownload): Promise<void> {
  await offlineBookStore.put({
    ...plainCopy(download),
    userId: userId.value,
    bookId: download.book.id,
    savedAt: new Date().toISOString(),
  })
  requestPersistentStorage()
  await refreshOfflineBooks()
}

export async function removeOfflineBook(bookId: string): Promise<void> {
  await offlineBookStore.remove(userId.value, bookId)
  await refreshOfflineBooks()
}

export function removeOfflineConfirmation(title: string): ConfirmOptions {
  return {
    title: 'Remover do aparelho?',
    message: `“${title}” deixa de abrir sem internet. Seu progresso continua salvo e você pode baixar de novo quando estiver conectado.`,
    confirmLabel: 'Remover',
    tone: 'danger',
    image: mascotAlert,
  }
}
