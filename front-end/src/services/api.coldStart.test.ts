import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

const DEFAULT_TIMEOUT_MS = 20_000

const loadModules = async () => ({ ...(await import('./api')), ...(await import('./serverWake')) })

const okResponse = (config: InternalAxiosRequestConfig): AxiosResponse => ({
  data: {},
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
})

const statusError = (config: InternalAxiosRequestConfig, status: number) =>
  new AxiosError('Falha', 'ERR_BAD_REQUEST', config, null, { ...okResponse(config), status })

const respondAfter = (delayMs: number) => (config: InternalAxiosRequestConfig) =>
  new Promise<AxiosResponse>((resolve) => window.setTimeout(() => resolve(okResponse(config)), delayMs))

describe('chamadas com o servidor dormindo', () => {
  const timeouts: number[] = []

  const recordTimeout = (config: InternalAxiosRequestConfig) => {
    timeouts.push(config.timeout ?? 0)
    return config
  }

  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'))
    localStorage.clear()
    sessionStorage.clear()
    timeouts.length = 0
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('espera mais na primeira chamada e volta ao tempo normal depois da resposta', async () => {
    const { api, COLD_START_TIMEOUT_MS } = await loadModules()
    api.defaults.adapter = async (config) => okResponse(recordTimeout(config))

    await api.post('/login', {})
    await api.get('/users/me')

    expect(timeouts).toEqual([COLD_START_TIMEOUT_MS, DEFAULT_TIMEOUT_MS])
  })

  it('volta a esperar mais depois de o app ficar ocioso', async () => {
    const { api, COLD_START_TIMEOUT_MS, IDLE_BEFORE_SLEEP_MS } = await loadModules()
    api.defaults.adapter = async (config) => okResponse(recordTimeout(config))

    await api.get('/users/me')
    vi.advanceTimersByTime(IDLE_BEFORE_SLEEP_MS + 1)
    await api.get('/users/me')

    expect(timeouts).toEqual([COLD_START_TIMEOUT_MS, COLD_START_TIMEOUT_MS])
  })

  it('trata uma resposta de erro do servidor como servidor acordado', async () => {
    const { api, COLD_START_TIMEOUT_MS } = await loadModules()
    api.defaults.adapter = async (config) => {
      throw statusError(recordTimeout(config), 401)
    }

    await expect(api.post('/login', {})).rejects.toBeInstanceOf(AxiosError)
    await expect(api.post('/login', {})).rejects.toBeInstanceOf(AxiosError)

    expect(timeouts).toEqual([COLD_START_TIMEOUT_MS, DEFAULT_TIMEOUT_MS])
  })

  it('continua esperando mais quando a chamada falha sem resposta', async () => {
    const { api, COLD_START_TIMEOUT_MS } = await loadModules()
    api.defaults.adapter = async (config) => {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, recordTimeout(config))
    }

    await expect(api.post('/login', {})).rejects.toBeInstanceOf(AxiosError)
    await expect(api.post('/login', {})).rejects.toBeInstanceOf(AxiosError)

    expect(timeouts).toEqual([COLD_START_TIMEOUT_MS, COLD_START_TIMEOUT_MS])
  })

  it('mostra o aviso durante a espera e esconde quando a resposta chega', async () => {
    const { api, isServerWaking, WAKING_NOTICE_DELAY_MS } = await loadModules()
    api.defaults.adapter = respondAfter(38_000)

    const login = api.post('/login', {})
    await vi.advanceTimersByTimeAsync(WAKING_NOTICE_DELAY_MS)
    expect(isServerWaking.value).toBe(true)

    await vi.advanceTimersByTimeAsync(38_000)
    await login
    expect(isServerWaking.value).toBe(false)
  })

  it('esconde o aviso quando a espera termina em erro', async () => {
    const { api, isServerWaking, WAKING_NOTICE_DELAY_MS, getApiErrorMessage } = await loadModules()
    api.defaults.adapter = (config) =>
      new Promise((_resolve, reject) =>
        window.setTimeout(
          () => reject(new AxiosError('timeout', AxiosError.ECONNABORTED, config)),
          config.timeout,
        ),
      )

    const login = api.post('/login', {}).catch((error: unknown) => getApiErrorMessage(error))
    await vi.advanceTimersByTimeAsync(WAKING_NOTICE_DELAY_MS)
    expect(isServerWaking.value).toBe(true)

    await vi.advanceTimersByTimeAsync(90_000)
    expect(await login).toBe('A requisição demorou demais. Tente novamente.')
    expect(isServerWaking.value).toBe(false)
  })

  it('não mostra o aviso com o servidor acordado', async () => {
    const { api, isServerWaking, markServerAwake, WAKING_NOTICE_DELAY_MS } = await loadModules()
    api.defaults.adapter = respondAfter(10_000)
    markServerAwake()

    const request = api.get('/users/me')
    await vi.advanceTimersByTimeAsync(WAKING_NOTICE_DELAY_MS)
    expect(isServerWaking.value).toBe(false)

    await vi.advanceTimersByTimeAsync(10_000)
    await request
  })

  it('acorda o servidor ao abrir o app sem mostrar aviso', async () => {
    const { api, warmUpServer, serverMayBeAsleep, isServerWaking, COLD_START_TIMEOUT_MS, WAKING_NOTICE_DELAY_MS } = await loadModules()
    const get = vi.spyOn(axios, 'get').mockImplementation(
      () => new Promise((resolve) => window.setTimeout(() => resolve({ status: 200 }), 38_000)),
    )

    warmUpServer()
    await vi.advanceTimersByTimeAsync(WAKING_NOTICE_DELAY_MS)

    expect(get).toHaveBeenCalledWith(`${api.defaults.baseURL}/healthcheck`, { timeout: COLD_START_TIMEOUT_MS })
    expect(isServerWaking.value).toBe(false)

    await vi.advanceTimersByTimeAsync(38_000)
    expect(serverMayBeAsleep()).toBe(false)
  })

  it('não chama o servidor de novo quando ele já respondeu', async () => {
    const { warmUpServer, markServerAwake } = await loadModules()
    const get = vi.spyOn(axios, 'get').mockResolvedValue({ status: 200 })
    markServerAwake()

    warmUpServer()

    expect(get).not.toHaveBeenCalled()
  })

  it('ignora a falha ao tentar acordar o servidor', async () => {
    const { warmUpServer, serverMayBeAsleep } = await loadModules()
    vi.spyOn(axios, 'get').mockRejectedValue(new Error('offline'))

    warmUpServer()
    await vi.advanceTimersByTimeAsync(0)

    expect(serverMayBeAsleep()).toBe(true)
  })
})
