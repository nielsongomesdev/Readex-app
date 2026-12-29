import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useReadingTimer } from './useReadingTimer'

describe('useReadingTimer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('conta o tempo enquanto está rodando e formata em mm:ss', () => {
    const timer = useReadingTimer()
    timer.start()
    vi.advanceTimersByTime(65_000)
    expect(timer.elapsedSeconds.value).toBe(65)
    expect(timer.formatted.value).toBe('01:05')
    expect(timer.running.value).toBe(true)
  })

  it('pausa, retoma e zera guardando a página inicial', () => {
    const timer = useReadingTimer()
    timer.start()
    vi.advanceTimersByTime(10_000)
    timer.pause()
    vi.advanceTimersByTime(10_000)
    expect(timer.elapsedSeconds.value).toBe(10)
    expect(timer.running.value).toBe(false)

    timer.start()
    vi.advanceTimersByTime(5_000)
    expect(timer.elapsedSeconds.value).toBe(15)

    timer.reset(42)
    expect(timer.elapsedSeconds.value).toBe(0)
    expect(timer.startPage.value).toBe(42)
    expect(timer.formatted.value).toBe('00:00')
  })

  it('para o intervalo quando o escopo que criou o cronômetro termina', () => {
    const scope = effectScope()
    const timer = scope.run(() => useReadingTimer())
    timer?.start()
    expect(vi.getTimerCount()).toBe(1)

    scope.stop()

    expect(vi.getTimerCount()).toBe(0)
    expect(timer?.running.value).toBe(false)
  })

  it('conta pelo relógio mesmo quando o navegador atrasa os ticks', () => {
    const timer = useReadingTimer()
    timer.start()

    vi.setSystemTime(Date.now() + 60_000)
    vi.advanceTimersByTime(1_000)

    expect(timer.elapsedSeconds.value).toBe(61)
  })
})
