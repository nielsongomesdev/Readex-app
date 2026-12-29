import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  api,
  clearStoredToken,
  getStoredToken,
  onSessionExpired,
  replaceStoredToken,
  storeToken,
} from './api'

const originalAdapter = api.defaults.adapter

const respondWithStatus = (status: number) => {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    throw new AxiosError('Falha', 'ERR_BAD_REQUEST', config, null, {
      status,
      statusText: '',
      data: {},
      headers: {},
      config,
    })
  }
}

describe('armazenamento do token', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('troca o token no localStorage quando a sessão é lembrada', () => {
    storeToken('antigo', true)
    replaceStoredToken('novo')

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('novo')
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull()
  })

  it('troca o token no sessionStorage quando a sessão não é lembrada', () => {
    storeToken('antigo', false)
    replaceStoredToken('novo')

    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBe('novo')
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull()
  })

  it('não cria sessão ao trocar o token sem estar logado', () => {
    replaceStoredToken('novo')

    expect(getStoredToken()).toBe('')
  })

  it('remove token e perfil dos dois armazenamentos', () => {
    storeToken('token', false)
    sessionStorage.setItem(USER_STORAGE_KEY, '{}')
    localStorage.setItem(USER_STORAGE_KEY, '{}')

    clearStoredToken()

    expect(getStoredToken()).toBe('')
    expect(sessionStorage.getItem(USER_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull()
  })
})

describe('resposta 401', () => {
  const sessionExpired = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    sessionExpired.mockClear()
    onSessionExpired(sessionExpired)
    respondWithStatus(401)
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    onSessionExpired(() => undefined)
  })

  it('encerra a sessão guardada e avisa quem trata a expiração', async () => {
    storeToken('expirado', true)

    await expect(api.get('/users/me')).rejects.toBeInstanceOf(AxiosError)

    expect(getStoredToken()).toBe('')
    expect(sessionExpired).toHaveBeenCalledTimes(1)
  })

  it('não trata como sessão expirada quando ninguém está logado', async () => {
    await expect(api.post('/login', {})).rejects.toBeInstanceOf(AxiosError)

    expect(sessionExpired).not.toHaveBeenCalled()
  })

  it('mantém a sessão em erros que não são 401', async () => {
    storeToken('valido', true)
    respondWithStatus(500)

    await expect(api.get('/users/me')).rejects.toBeInstanceOf(AxiosError)

    expect(getStoredToken()).toBe('valido')
    expect(sessionExpired).not.toHaveBeenCalled()
  })
})
