import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { downloadBook, findOfflineBook, offlineBooks, refreshOfflineBooks, removeOfflineBook } from './offlineLibrary'
import { offlineBookStore, type OfflineBook } from '@/lib/offlineBooks'
import { clearSession, logout, setSession } from '@/store/userStore'
import { readPendingProgress, storePendingProgress } from '@/lib/pendingProgress'
import { offlineAvailability, offlineRecord, offlineSummary, offlineText, useMemoryOfflineStore } from '@/testing/offlineBookFixtures'

describe('biblioteca offline', () => {
  let records: Map<string, OfflineBook>

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    records = useMemoryOfflineStore()
    offlineBooks.value = []
  })

  afterEach(() => {
    vi.restoreAllMocks()
    clearSession()
  })

  it('segue sem o livro baixado quando o armazenamento do aparelho não responde', async () => {
    vi.useFakeTimers()
    vi.spyOn(offlineBookStore, 'get').mockReturnValue(new Promise(() => undefined))

    const lookup = findOfflineBook('PG1')
    await vi.advanceTimersByTimeAsync(3000)

    await expect(lookup).resolves.toBeNull()
    vi.useRealTimers()
  })

  it('guarda o livro da conta atual como dados simples', async () => {
    const book = reactive(offlineSummary('PG1'))

    await downloadBook({ book, text: offlineText('PG1'), availability: offlineAvailability() })

    const stored = records.get('alice:PG1')!
    expect(stored).toMatchObject({ userId: 'alice', bookId: 'PG1', book: offlineSummary('PG1') })
    expect(stored.text.pages).toHaveLength(10)
    expect(() => structuredClone(stored)).not.toThrow()
    expect(offlineBooks.value.map((entry) => entry.bookId)).toEqual(['PG1'])
  })

  it('lista só os livros da conta atual, do mais recente para o mais antigo', async () => {
    records.set('alice:PG1', offlineRecord('alice', 'PG1', '2026-12-29T10:00:00.000Z'))
    records.set('alice:PG2', offlineRecord('alice', 'PG2', '2026-12-30T10:00:00.000Z'))
    records.set('bob:PG3', offlineRecord('bob', 'PG3'))

    await refreshOfflineBooks()

    expect(offlineBooks.value.map((entry) => entry.bookId)).toEqual(['PG2', 'PG1'])
  })

  it('encontra um livro baixado e devolve nulo para o que não foi baixado', async () => {
    records.set('alice:PG1', offlineRecord('alice', 'PG1'))

    expect((await findOfflineBook('PG1'))?.bookId).toBe('PG1')
    expect(await findOfflineBook('PG9')).toBeNull()
  })

  it('remove o livro e atualiza a lista', async () => {
    records.set('alice:PG1', offlineRecord('alice', 'PG1'))
    await refreshOfflineBooks()

    await removeOfflineBook('PG1')

    expect(records.size).toBe(0)
    expect(offlineBooks.value).toEqual([])
  })

  it('sair da conta apaga os livros baixados e o progresso pendente dela, sem tocar nos de outra conta', async () => {
    records.set('alice:PG1', offlineRecord('alice', 'PG1'))
    records.set('bob:PG3', offlineRecord('bob', 'PG3'))
    storePendingProgress('alice', { bookId: 'PG1', status: 'Lendo', pagesRead: 4, book: { id: 'PG1', title: 'Dom Casmurro', author: 'Machado de Assis' }, updatedAt: '2026-12-30T10:00:00.000Z' })

    logout()
    await Promise.resolve()

    expect([...records.keys()]).toEqual(['bob:PG3'])
    expect(readPendingProgress('alice')).toEqual([])
  })

  it('trata o armazenamento indisponível como nenhum livro baixado', async () => {
    vi.mocked(offlineBookStore.get).mockRejectedValue(new Error('indisponível'))
    vi.mocked(offlineBookStore.list).mockRejectedValue(new Error('indisponível'))

    await refreshOfflineBooks()

    expect(await findOfflineBook('PG1')).toBeNull()
    expect(offlineBooks.value).toEqual([])
  })

  it('avisa quem chamou quando não consegue guardar o livro', async () => {
    vi.mocked(offlineBookStore.put).mockRejectedValue(new Error('sem espaço'))

    await expect(downloadBook({ book: offlineSummary('PG1'), text: offlineText('PG1'), availability: offlineAvailability() })).rejects.toThrow('sem espaço')
  })
})
