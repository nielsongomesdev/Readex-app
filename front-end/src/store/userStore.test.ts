import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY, api } from '../services/api'
import { readerPositionKey } from '../lib/readerPosition'
import { RECENT_SEARCHES_KEY } from '../lib/recentSearches'
import { readPendingProgress, storePendingProgress, type PendingProgress } from '../lib/pendingProgress'
import { offlineRecord, useMemoryOfflineStore } from '../testing/offlineBookFixtures'
import { bio, handle, loadUser, logout, monthlyGoal, renewSessionToken, setSession, token, user } from './userStore'

const ALICE = { id: 'alice', name: 'Alice', email: 'alice@readex.test' }
const BRUNO = { id: 'bruno', name: 'Bruno', email: 'bruno@readex.test' }

const pendingProgress = (bookId: string): PendingProgress => ({
  bookId,
  status: 'Lendo',
  pagesRead: 4,
  book: { id: bookId, title: 'Dom Casmurro', author: 'Machado de Assis' },
  updatedAt: '2026-12-30T10:00:00.000Z',
})

describe('sessão do usuário', () => {
  beforeEach(() => {
    logout()
    localStorage.clear()
    sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('não herda o perfil de outra conta ao iniciar uma sessão', () => {
    setSession('token-alice', { ...ALICE, handle: 'alice', bio: 'Leitora', avatarUrl: 'preset:mascot-2', monthlyGoal: 9 })

    setSession('token-bruno', BRUNO)

    expect(user.value).toMatchObject({ id: 'bruno', handle: null, bio: null, avatarUrl: null, favoriteGenres: [] })
    expect(handle.value).toBe('')
    expect(bio.value).toBe('')
  })

  it('carrega o perfil completo do servidor depois de entrar', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { ...BRUNO, bio: 'Bio real', monthlyGoal: 7, favoriteGenres: ['Terror'] } })
    setSession('token-bruno', BRUNO)

    await loadUser()

    expect(api.get).toHaveBeenCalledWith('/users/me')
    expect(bio.value).toBe('Bio real')
    expect(monthlyGoal.value).toBe(7)
  })

  it('guarda o perfil só na sessão do navegador quando o login não é lembrado', () => {
    setSession('token-alice', ALICE, false)

    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull()
    expect(JSON.parse(sessionStorage.getItem(USER_STORAGE_KEY) ?? '{}')).toMatchObject({ id: 'alice' })
  })

  it('troca o token sem encerrar a sessão', () => {
    setSession('token-antigo', ALICE, false)

    renewSessionToken('token-novo')

    expect(token.value).toBe('token-novo')
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBe('token-novo')
    expect(user.value?.id).toBe('alice')
  })

  it('ao entrar, apaga do aparelho os livros e o progresso pendente deixados por outra conta', async () => {
    const records = useMemoryOfflineStore()
    records.set('alice:PG1', offlineRecord('alice', 'PG1'))
    records.set('bruno:PG3', offlineRecord('bruno', 'PG3'))
    storePendingProgress('alice', pendingProgress('PG1'))
    storePendingProgress('bruno', pendingProgress('PG3'))

    setSession('token-bruno', BRUNO)
    await Promise.resolve()

    expect([...records.keys()]).toEqual(['bruno:PG3'])
    expect(readPendingProgress('alice')).toEqual([])
    expect(readPendingProgress('bruno')).toHaveLength(1)
  })

  it('mantém os livros baixados quando a mesma conta entra de novo depois da sessão expirar', async () => {
    const records = useMemoryOfflineStore()
    records.set('alice:PG1', offlineRecord('alice', 'PG1'))
    storePendingProgress('alice', pendingProgress('PG1'))

    setSession('token-novo', ALICE)
    await Promise.resolve()

    expect([...records.keys()]).toEqual(['alice:PG1'])
    expect(readPendingProgress('alice')).toHaveLength(1)
  })

  it('apaga buscas recentes e posições de leitura ao sair', () => {
    setSession('token-alice', ALICE)
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(['duna']))
    localStorage.setItem(readerPositionKey('alice', 'PG1'), '12')
    localStorage.setItem('theme', 'dark')

    logout()

    expect(localStorage.getItem(RECENT_SEARCHES_KEY)).toBeNull()
    expect(localStorage.getItem(readerPositionKey('alice', 'PG1'))).toBeNull()
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem('theme')).toBe('dark')
  })
})
