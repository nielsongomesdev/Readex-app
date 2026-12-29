import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'

const router = vi.hoisted(() => ({ push: vi.fn(), route: { query: {} as Record<string, string> } }))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: router.push }), useRoute: () => router.route }))
vi.mock('../lib/googleAuth', () => ({
  isGoogleAuthConfigured: true,
  preloadGoogleIdentity: vi.fn(),
  requestGoogleAccessToken: vi.fn().mockResolvedValue('google-access-token'),
}))
vi.mock('../lib/supabase', () => ({ isSupabaseConfigured: false, signInWithGoogle: vi.fn() }))

import { api } from '../services/api'
import { bio, logout, monthlyGoal } from '../store/userStore'
import { useGoogleSignIn } from './useGoogleSignIn'

const SESSION_USER = { id: 'bruno', name: 'Bruno', email: 'bruno@readex.test' }
const FULL_PROFILE = { ...SESSION_USER, bio: 'Bio real', monthlyGoal: 7, favoriteGenres: ['Terror'] }

const mountSignIn = () => {
  let signIn: ReturnType<typeof useGoogleSignIn> | undefined
  const Host = defineComponent({
    setup() {
      signIn = useGoogleSignIn()
      return () => h('div')
    },
  })
  mount(Host)
  return signIn as ReturnType<typeof useGoogleSignIn>
}

describe('useGoogleSignIn', () => {
  beforeEach(() => {
    logout()
    localStorage.clear()
    sessionStorage.clear()
    router.push.mockClear()
    router.route.query = {}
    vi.restoreAllMocks()
  })

  it('carrega o perfil completo antes de sair da tela de login', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ data: { token: 'token-readex', user: SESSION_USER } })
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: FULL_PROFILE })

    await mountSignIn().signInWithGoogle()
    await flushPromises()

    expect(get).toHaveBeenCalledWith('/users/me')
    expect(bio.value).toBe('Bio real')
    expect(monthlyGoal.value).toBe(7)
    expect(router.push).toHaveBeenCalledWith('/dashboard')
    expect(get.mock.invocationCallOrder[0]).toBeLessThan(router.push.mock.invocationCallOrder[0] ?? 0)
  })

  it('só redireciona para caminhos internos', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ data: { token: 'token-readex', user: SESSION_USER } })
    vi.spyOn(api, 'get').mockResolvedValue({ data: FULL_PROFILE })
    router.route.query = { redirect: 'https://malicioso.test' }

    await mountSignIn().signInWithGoogle()

    expect(router.push).toHaveBeenCalledWith('/dashboard')
  })
})
