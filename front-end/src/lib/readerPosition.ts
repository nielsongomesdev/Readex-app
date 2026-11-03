const PREFIX = 'readex-reader-position:'

export function readerPositionKey(bookId: string): string {
  return `${PREFIX}${bookId}`
}
