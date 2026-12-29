const PREFIX = 'readex-reader-position:'

export interface ReaderResume {
  storedReaderPage: number | null
  savedPhysicalPage: number
  readerTotal: number
  physicalTotal: number | null
}

export function readerPositionKey(userId: string, bookId: string): string {
  return `${PREFIX}${userId}:${bookId}`
}

export function clearReaderPositions() {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
    for (const key of keys) {
      if (key?.startsWith(PREFIX)) localStorage.removeItem(key)
    }
  } catch {
    return
  }
}

function clampReaderPage(page: number, readerTotal: number): number {
  return Math.min(Math.max(page, 1), readerTotal)
}

export function toPhysicalPage(readerPage: number, readerTotal: number, physicalTotal: number | null): number {
  if (!physicalTotal || physicalTotal === readerTotal) return readerPage
  return Math.round((readerPage / readerTotal) * physicalTotal)
}

export function toReaderPage(physicalPage: number, readerTotal: number, physicalTotal: number | null): number {
  if (!physicalTotal || physicalTotal === readerTotal) return clampReaderPage(physicalPage, readerTotal)
  return clampReaderPage(Math.round((physicalPage / physicalTotal) * readerTotal), readerTotal)
}

export function resumeReaderPage({ storedReaderPage, savedPhysicalPage, readerTotal, physicalTotal }: ReaderResume): number {
  const savedReaderPage = toReaderPage(savedPhysicalPage, readerTotal, physicalTotal)
  if (storedReaderPage === null) return savedReaderPage
  const storedPage = clampReaderPage(storedReaderPage, readerTotal)
  const storedIsBehindSavedProgress = toPhysicalPage(storedPage, readerTotal, physicalTotal) < savedPhysicalPage
  return storedIsBehindSavedProgress ? savedReaderPage : storedPage
}
