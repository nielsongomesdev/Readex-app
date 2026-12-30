import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { settleWithin } from './settleWithin'

describe('settleWithin', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('entrega o resultado da tarefa que termina a tempo', async () => {
    await expect(settleWithin(Promise.resolve('pronto'), 1000, 'reserva')).resolves.toBe('pronto')
  })

  it('entrega o valor reserva quando a tarefa não responde no prazo', async () => {
    const result = settleWithin(new Promise<string>(() => undefined), 1000, 'reserva')

    await vi.advanceTimersByTimeAsync(1000)

    await expect(result).resolves.toBe('reserva')
  })

  it('repassa a falha da tarefa', async () => {
    await expect(settleWithin(Promise.reject(new Error('falhou')), 1000, 'reserva')).rejects.toThrow('falhou')
  })
})
