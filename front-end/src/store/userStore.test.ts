import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY, api } from '../services/api'
import { readerPositionKey } from '../lib/readerPosition'
import { RECENT_SEARCHES_KEY } from '../lib/recentSearches'
import { bio, handle, loadUser, logout, monthlyGoal, renewSessionToken, setSession, token, user } from './userStore'

const ALICE = { id: 'alice', name: 'Alice', email: 'alice@readex.test' }
const BRUNO = { id: 'bruno', name: 'Bruno', email: 'bruno@readex.test' }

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
