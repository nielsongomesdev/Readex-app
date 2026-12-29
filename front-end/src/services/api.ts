import axios, { AxiosError } from 'axios'

export const TOKEN_STORAGE_KEY = 'token'
export const USER_STORAGE_KEY = 'user'

const UNAUTHORIZED_STATUS = 401

type SessionExpiredHandler = () => void

let sessionExpiredHandler: SessionExpiredHandler = () => undefined

export function onSessionExpired(handler: SessionExpiredHandler) {
  sessionExpiredHandler = handler
}

export function tokenStorage(): Storage | null {
  try {
    return [localStorage, sessionStorage].find((storage) => storage.getItem(TOKEN_STORAGE_KEY)) ?? null
  } catch {
    return null
  }
}

export function getStoredToken(): string {
  return tokenStorage()?.getItem(TOKEN_STORAGE_KEY) ?? ''
}

export function storeToken(token: string, remember: boolean) {
  clearStoredToken()
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(TOKEN_STORAGE_KEY, token)
}

export function replaceStoredToken(token: string) {
  tokenStorage()?.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken() {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(TOKEN_STORAGE_KEY)
    storage.removeItem(USER_STORAGE_KEY)
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3333',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
})

api.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === UNAUTHORIZED_STATUS && getStoredToken()) {
      clearStoredToken()
      sessionExpiredHandler()
    }
    return Promise.reject(error)
  },
)

export function getApiErrorMessage(error: unknown, fallback = 'Algo deu errado. Tente novamente.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: string; message?: string } | undefined
    if (data?.error) return data.error
    if (data?.message) return data.message
    if (error.code === 'ECONNABORTED') return 'A requisição demorou demais. Tente novamente.'
    if (!error.response) return 'Não foi possível conectar ao servidor. Verifique sua conexão.'
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export default api
