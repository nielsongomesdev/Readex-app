import { beforeEach, describe, expect, it } from 'vitest'
import router, { leaveExpiredSession } from './index'
import { getStoredToken, storeToken } from '../services/api'

const PROTECTED_PATH = '/estante?ordem=recentes'

describe('sessão expirada', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('mantém o visitante na página pública de redefinição de senha', async () => {
    storeToken('expirado', true)
    await router.push('/reset-password?token=abc')

    await leaveExpiredSession()

    expect(getStoredToken()).toBe('')
    expect(router.currentRoute.value.name).toBe('reset-password')
    expect(router.currentRoute.value.query.token).toBe('abc')
  })

  it('leva ao login guardando a página protegida em que o leitor estava', async () => {
    storeToken('expirado', true)
    await router.push(PROTECTED_PATH)
    expect(router.currentRoute.value.name).toBe('estante')

    await leaveExpiredSession()

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query).toEqual({ expired: '1', redirect: PROTECTED_PATH })
  })
})
