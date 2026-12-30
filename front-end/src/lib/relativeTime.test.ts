import { describe, expect, it } from 'vitest'
import { timeAgo } from './relativeTime'

const NOW = new Date('2026-12-30T15:00:00.000Z').getTime()
const before = (ms: number) => new Date(NOW - ms).toISOString()

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('timeAgo', () => {
  it('mostra "agora" no primeiro minuto', () => {
    expect(timeAgo(before(30_000), NOW)).toBe('agora')
  })

  it('conta minutos, horas e dias', () => {
    expect(timeAgo(before(5 * MINUTE), NOW)).toBe('há 5 min')
    expect(timeAgo(before(3 * HOUR), NOW)).toBe('há 3 h')
    expect(timeAgo(before(DAY), NOW)).toBe('há 1 dia')
    expect(timeAgo(before(12 * DAY), NOW)).toBe('há 12 dias')
  })

  it('mostra a data depois de 30 dias', () => {
    expect(timeAgo('2026-10-05T12:00:00.000Z', NOW)).toMatch(/^5 de out/)
  })
})
