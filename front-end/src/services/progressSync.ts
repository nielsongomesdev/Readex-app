import { isNetworkFailure } from './api'
import { booksApi, type BookPayload } from './books'
import { shelfApi, type ShelfItem, type ShelfStatus } from './shelf'
import { isAuthenticated, userId } from '@/store/userStore'
import { readPendingProgress, removePendingProgress, storePendingProgress, type PendingProgress } from '@/lib/pendingProgress'

export interface ProgressUpdate {
  book: BookPayload
  status: ShelfStatus
  pagesRead: number
  registered: boolean
}

export type ProgressOutcome = 'saved' | 'pending'

const FINISHED: ShelfStatus = 'Lido'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

function queue(update: ProgressUpdate): ProgressOutcome {
  storePendingProgress(userId.value, {
    bookId: update.book.id,
    status: update.status,
    pagesRead: update.pagesRead,
    book: update.book,
    updatedAt: new Date().toISOString(),
  })
  return 'pending'
}

async function send(update: Omit<ProgressUpdate, 'registered'>, registered: boolean) {
  if (!registered) await booksApi.register(update.book)
  await shelfApi.save({ bookId: update.book.id, status: update.status, pagesRead: update.pagesRead })
}

export async function saveProgress(update: ProgressUpdate): Promise<ProgressOutcome> {
  if (isOffline()) return queue(update)
  try {
    await send(update, update.registered)
  } catch (error) {
    if (!isNetworkFailure(error)) throw error
    return queue(update)
  }
  removePendingProgress(userId.value, update.book.id)
  return 'saved'
}

function serverIsAhead(current: ShelfItem | undefined, pending: PendingProgress): boolean {
  if (!current) return false
  if (current.status === FINISHED) return true
  return pending.status !== FINISHED && current.pagesRead >= pending.pagesRead
}

async function sendEntry(entry: PendingProgress, current: ShelfItem | undefined) {
  if (serverIsAhead(current, entry)) return
  try {
    await send(entry, Boolean(current))
  } catch (error) {
    if (isNetworkFailure(error)) throw error
  }
}

async function sendPending(owner: string, pending: PendingProgress[]) {
  const shelf = (await shelfApi.list()).data
  for (const entry of pending) {
    await sendEntry(
      entry,
      shelf.find((item) => item.bookId === entry.bookId),
    )
    removePendingProgress(owner, entry.bookId)
  }
}

let syncInFlight: Promise<void> | null = null

function runSync(owner: string, pending: PendingProgress[]): Promise<void> {
  syncInFlight = sendPending(owner, pending)
    .catch(() => undefined)
    .finally(() => {
      syncInFlight = null
    })
  return syncInFlight
}

export function syncPendingProgress(): Promise<void> {
  if (syncInFlight) return syncInFlight
  const owner = userId.value
  const pending = owner && isAuthenticated() ? readPendingProgress(owner) : []
  if (isOffline() || pending.length === 0) return Promise.resolve()
  return runSync(owner, pending)
}

export function startProgressSync() {
  window.addEventListener('online', () => void syncPendingProgress())
  void syncPendingProgress()
}
