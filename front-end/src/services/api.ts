import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { COLD_START_TIMEOUT_MS, markServerAwake, serverMayBeAsleep, watchSlowRequest } from './serverWake'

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

const slowRequestWatchers = new WeakMap<InternalAxiosRequestConfig, () => void>()

function waitForServerToWake(config: InternalAxiosRequestConfig) {
  config.timeout = Math.max(config.timeout ?? 0, COLD_START_TIMEOUT_MS)
  slowRequestWatchers.set(config, watchSlowRequest())
}

function settleRequest(config: InternalAxiosRequestConfig | undefined) {
  if (!config) return
  slowRequestWatchers.get(config)?.()
  slowRequestWatchers.delete(config)
}

export function warmUpServer() {
  if (!serverMayBeAsleep()) return
  axios
    .get(`${api.defaults.baseURL}/healthcheck`, { timeout: COLD_START_TIMEOUT_MS })
    .then(() => markServerAwake())
    .catch(() => undefined)
}

api.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (serverMayBeAsleep()) waitForServerToWake(config)
  return config
})

api.interceptors.response.use(
  (response) => {
    markServerAwake()
    settleRequest(response.config)
    return response
  },
  (error: AxiosError) => {
    settleRequest(error.config)
    if (error.response) markServerAwake()
    if (error.response?.status === UNAUTHORIZED_STATUS && getStoredToken()) {
      clearStoredToken()
      sessionExpiredHandler()
    }
    return Promise.reject(error)
  },
)

export function isNetworkFailure(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response
}

export function responseStatus(error: unknown): number | null {
  return axios.isAxiosError(error) ? (error.response?.status ?? null) : null
}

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
