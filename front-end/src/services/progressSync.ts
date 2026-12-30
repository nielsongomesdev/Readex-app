import { isNetworkFailure, responseStatus } from './api'
import { booksApi, type BookPayload } from './books'
import { shelfApi, type ShelfItem, type ShelfStatus } from './shelf'
import { isAuthenticated, userId } from '@/store/userStore'
import { findPendingProgress, readPendingProgress, removePendingProgress, storePendingProgress, type PendingProgress } from '@/lib/pendingProgress'

export interface ProgressUpdate {
  book: BookPayload
  status: ShelfStatus
  pagesRead: number
  registered: boolean
}

export type ProgressOutcome = 'saved' | 'pending'

const FINISHED: ShelfStatus = 'Lido'
const REFUSED_FOR_GOOD_STATUSES = [400, 404, 422]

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

let syncInFlight: Promise<void> | null = null

export async function saveProgress(update: ProgressUpdate): Promise<ProgressOutcome> {
  if (isOffline()) return queue(update)
  await syncInFlight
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

const isRefusedForGood = (error: unknown) => REFUSED_FOR_GOOD_STATUSES.includes(responseStatus(error) ?? 0)

const isStillQueued = (owner: string, entry: PendingProgress) => findPendingProgress(owner, entry.bookId)?.updatedAt === entry.updatedAt

async function settleEntry(entry: PendingProgress, current: ShelfItem | undefined): Promise<boolean> {
  if (serverIsAhead(current, entry)) return true
  try {
    await send(entry, Boolean(current))
    return true
  } catch (error) {
    if (isNetworkFailure(error)) throw error
    return isRefusedForGood(error)
  }
}

async function sendPending(owner: string, pending: PendingProgress[]) {
  const shelf = (await shelfApi.list()).data
  for (const entry of pending) {
    if (!isStillQueued(owner, entry)) continue
    const settled = await settleEntry(
      entry,
      shelf.find((item) => item.bookId === entry.bookId),
    )
    if (settled && isStillQueued(owner, entry)) removePendingProgress(owner, entry.bookId)
  }
}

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
