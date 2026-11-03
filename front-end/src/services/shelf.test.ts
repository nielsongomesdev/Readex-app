import { describe, expect, it } from 'vitest'
import { computeProgress, shelfItemToBook, type ShelfItem } from './shelf'

describe('computeProgress', () => {
  it('calcula a porcentagem com base no total de páginas', () => {
    expect(computeProgress(50, 200)).toBe(25)
    expect(computeProgress(0, 200)).toBe(0)
    expect(computeProgress(250, 200)).toBe(100)
  })

  it('considera 100% quando o status é Lido e 0% sem total conhecido', () => {
    expect(computeProgress(10, 200, 'Lido')).toBe(100)
    expect(computeProgress(10, null)).toBe(0)
  })
})

describe('shelfItemToBook', () => {
  it('mapeia o item da estante com os campos usados pelas telas', () => {
    const item: ShelfItem = {
      id: 'ub1',
      userId: 'u1',
      bookId: 'PG55752',
      status: 'Lendo',
      pagesRead: 73,
      createdAt: '2026-11-01T10:00:00.000Z',
      updatedAt: '2026-11-03T10:00:00.000Z',
      book: {
        id: 'PG55752',
        title: 'Dom Casmurro',
        author: 'Machado de Assis',
        description: null,
        coverUrl: 'https://www.gutenberg.org/cache/epub/55752/pg55752.cover.medium.jpg',
        pageCount: 292,
        categories: ['Adultery'],
      },
    }
    expect(shelfItemToBook(item)).toMatchObject({
      id: 'PG55752',
      title: 'Dom Casmurro',
      author: 'Machado de Assis',
      status: 'Lendo',
      pagesRead: 73,
      pageCount: 292,
      progress: 25,
      categories: ['Adultery'],
    })
  })
})
