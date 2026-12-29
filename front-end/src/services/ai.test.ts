import { beforeEach, describe, expect, it, vi } from 'vitest'

const ENABLED_STATUS = { enabled: true, provider: 'gemini', model: 'modelo', features: ['assistant'] }

describe('status da IA', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.restoreAllMocks()
  })

  it('tenta de novo depois de uma falha transitória', async () => {
    const { api } = await import('./api')
    const { useAiStatus } = await import('./ai')
    const get = vi.spyOn(api, 'get').mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ data: ENABLED_STATUS })

    const first = useAiStatus()
    await first.ready
    expect(first.status.value).toBeNull()
    expect(first.failed.value).toBe(true)

    const second = useAiStatus()
    await second.ready

    expect(get).toHaveBeenCalledTimes(2)
    expect(second.status.value?.enabled).toBe(true)
    expect(second.failed.value).toBe(false)
  })

  it('reaproveita a resposta quando o status já foi carregado', async () => {
    const { api } = await import('./api')
    const { useAiStatus } = await import('./ai')
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: ENABLED_STATUS })

    await useAiStatus().ready
    await useAiStatus().ready

    expect(get).toHaveBeenCalledTimes(1)
  })
})
