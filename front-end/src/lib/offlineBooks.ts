import type { BookSummary } from '@/services/books'
import type { ReadingAvailability, ReadingText } from '@/services/reading'

const DATABASE = 'readex-offline'
const DATABASE_VERSION = 1
const STORE = 'books'
const USER_INDEX = 'userId'

export interface OfflineBook {
  userId: string
  bookId: string
  book: BookSummary
  text: ReadingText
  availability: ReadingAvailability
  savedAt: string
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: ['userId', 'bookId'] })
      store.createIndex(USER_INDEX, USER_INDEX)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode)
      const request = operation(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

type RecordKey = [userId: string, bookId: string]

const isRecordKey = (key: IDBValidKey): key is RecordKey =>
  Array.isArray(key) && key.length === 2 && key.every((part) => typeof part === 'string')

export const offlineBookStore = {
  async put(record: OfflineBook): Promise<void> {
    await run('readwrite', (store) => store.put(record))
  },

  async get(userId: string, bookId: string): Promise<OfflineBook | null> {
    const record = await run<OfflineBook | undefined>('readonly', (store) => store.get([userId, bookId]))
    return record ?? null
  },

  list(userId: string): Promise<OfflineBook[]> {
    return run<OfflineBook[]>('readonly', (store) => store.index(USER_INDEX).getAll(userId))
  },

  async remove(userId: string, bookId: string): Promise<void> {
    await run('readwrite', (store) => store.delete([userId, bookId]))
  },

  async clear(userId: string): Promise<void> {
    const records = await this.list(userId)
    await Promise.all(records.map((record) => this.remove(userId, record.bookId)))
  },

  async clearOthers(userId: string): Promise<void> {
    const keys = await run('readonly', (store) => store.getAllKeys())
    const fromOthers = keys.filter(isRecordKey).filter(([owner]) => owner !== userId)
    await Promise.all(fromOthers.map(([owner, bookId]) => this.remove(owner, bookId)))
  },
}

export type OfflineBookStore = typeof offlineBookStore
