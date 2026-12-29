import { describe, expect, it } from 'vitest'
import { finishedDate, shelfItemToBook, type ShelfItem } from './shelf'

const ITEM: ShelfItem = {
  id: 's1',
  userId: 'u1',
  bookId: 'b1',
  status: 'Lido',
  pagesRead: 300,
  finishedAt: '2026-03-10T15:00:00.000Z',
  createdAt: '2026-01-05T15:00:00.000Z',
  updatedAt: '2026-12-29T15:00:00.000Z',
  book: { id: 'b1', title: 'Duna', author: 'Frank Herbert', description: null, coverUrl: null },
}

describe('data de conclusão', () => {
  it('usa a data em que o livro foi concluído, não a da última alteração', () => {
    expect(finishedDate(ITEM)).toBe(ITEM.finishedAt)
    expect(shelfItemToBook(ITEM).finishedAt).toBe(ITEM.finishedAt)
  })

  it('cai para a última alteração quando a API ainda não manda a data de conclusão', () => {
    expect(finishedDate({ updatedAt: ITEM.updatedAt })).toBe(ITEM.updatedAt)
    expect(finishedDate({ finishedAt: null, updatedAt: ITEM.updatedAt })).toBe(ITEM.updatedAt)
  })
})
