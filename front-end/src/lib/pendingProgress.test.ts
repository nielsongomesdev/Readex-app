import { beforeEach, describe, expect, it } from 'vitest'
import { clearOtherPendingProgress, clearPendingProgress, findPendingProgress, readPendingProgress, removePendingProgress, storePendingProgress, type PendingProgress } from './pendingProgress'

const entry = (bookId: string, pagesRead: number): PendingProgress => ({
  bookId,
  status: 'Lendo',
  pagesRead,
  book: { id: bookId, title: 'Livro', author: 'Autora' },
  updatedAt: '2026-12-30T10:00:00.000Z',
})

describe('progresso pendente de sincronização', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('começa vazio', () => {
    expect(readPendingProgress('alice')).toEqual([])
    expect(findPendingProgress('alice', 'PG1')).toBeNull()
  })

  it('guarda só o progresso mais recente de cada livro', () => {
    storePendingProgress('alice', entry('PG1', 5))
    storePendingProgress('alice', entry('PG2', 3))
    storePendingProgress('alice', entry('PG1', 9))

    expect(readPendingProgress('alice')).toHaveLength(2)
    expect(findPendingProgress('alice', 'PG1')?.pagesRead).toBe(9)
  })

  it('separa o progresso de cada conta', () => {
    storePendingProgress('alice', entry('PG1', 5))

    expect(readPendingProgress('bob')).toEqual([])
  })

  it('remove um livro sem apagar os outros', () => {
    storePendingProgress('alice', entry('PG1', 5))
    storePendingProgress('alice', entry('PG2', 3))

    removePendingProgress('alice', 'PG1')

    expect(readPendingProgress('alice').map((pending) => pending.bookId)).toEqual(['PG2'])
  })

  it('apaga tudo de uma conta', () => {
    storePendingProgress('alice', entry('PG1', 5))

    clearPendingProgress('alice')

    expect(readPendingProgress('alice')).toEqual([])
    expect(localStorage.length).toBe(0)
  })

  it('apaga o progresso das outras contas sem tocar no da conta atual nem em outros dados', () => {
    storePendingProgress('alice', entry('PG1', 5))
    storePendingProgress('bruno', entry('PG3', 9))
    localStorage.setItem('theme', 'dark')

    clearOtherPendingProgress('bruno')

    expect(readPendingProgress('alice')).toEqual([])
    expect(readPendingProgress('bruno')).toHaveLength(1)
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('ignora um registro corrompido', () => {
    localStorage.setItem('readex-pending-progress:alice', '{nao-e-json')

    expect(readPendingProgress('alice')).toEqual([])
  })
})
