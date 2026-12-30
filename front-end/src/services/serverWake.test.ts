import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const loadServerWake = () => import('./serverWake')

describe('servidor acordando', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('considera que o servidor pode estar dormindo antes da primeira resposta', async () => {
    const { serverMayBeAsleep } = await loadServerWake()

    expect(serverMayBeAsleep()).toBe(true)
  })

  it('considera o servidor acordado logo depois de uma resposta', async () => {
    const { markServerAwake, serverMayBeAsleep } = await loadServerWake()

    markServerAwake()

    expect(serverMayBeAsleep()).toBe(false)
  })

  it('volta a considerar o servidor dormindo depois do tempo ocioso', async () => {
    const { IDLE_BEFORE_SLEEP_MS, markServerAwake, serverMayBeAsleep } = await loadServerWake()

    markServerAwake()
    vi.advanceTimersByTime(IDLE_BEFORE_SLEEP_MS)
    expect(serverMayBeAsleep()).toBe(false)

    vi.advanceTimersByTime(1)
    expect(serverMayBeAsleep()).toBe(true)
  })

  it('só avisa quando a chamada passa do tempo de espera normal', async () => {
    const { WAKING_NOTICE_DELAY_MS, isServerWaking, watchSlowRequest } = await loadServerWake()

    watchSlowRequest()
    vi.advanceTimersByTime(WAKING_NOTICE_DELAY_MS - 1)
    expect(isServerWaking.value).toBe(false)

    vi.advanceTimersByTime(1)
    expect(isServerWaking.value).toBe(true)
  })

  it('não avisa quando a chamada termina rápido', async () => {
    const { WAKING_NOTICE_DELAY_MS, isServerWaking, watchSlowRequest } = await loadServerWake()

    const stop = watchSlowRequest()
    stop()
    vi.advanceTimersByTime(WAKING_NOTICE_DELAY_MS)

    expect(isServerWaking.value).toBe(false)
  })

  it('mantém o aviso enquanto houver outra chamada lenta', async () => {
    const { WAKING_NOTICE_DELAY_MS, isServerWaking, watchSlowRequest } = await loadServerWake()

    const stopFirst = watchSlowRequest()
    const stopSecond = watchSlowRequest()
    vi.advanceTimersByTime(WAKING_NOTICE_DELAY_MS)

    stopFirst()
    stopFirst()
    expect(isServerWaking.value).toBe(true)

    stopSecond()
    expect(isServerWaking.value).toBe(false)
  })
})
