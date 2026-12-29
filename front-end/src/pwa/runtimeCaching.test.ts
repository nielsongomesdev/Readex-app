import { describe, expect, it } from 'vitest'
import { buildRuntimeCaching, readingAvailabilityPattern, readingTextPattern } from './runtimeCaching'

const API_URL = 'https://api.readex.test'
const PERSONAL_PATHS = ['/shelf', '/users/me', '/users/me/stats', '/reviews', '/ai/status', '/ai/assistant/conversation', '/login']

const matchesFromStart = (pattern: RegExp, url: string) => pattern.exec(url)?.index === 0

describe('cache do service worker', () => {
  it('casa o texto e a disponibilidade de leitura a partir do início da URL da API', () => {
    expect(matchesFromStart(readingTextPattern(API_URL), `${API_URL}/reading/PG123/text`)).toBe(true)
    expect(matchesFromStart(readingAvailabilityPattern(API_URL), `${API_URL}/reading/PG123`)).toBe(true)
  })

  it('ignora a mesma rota em outra origem', () => {
    expect(readingTextPattern(API_URL).test('https://outro.test/reading/PG123/text')).toBe(false)
    expect(readingAvailabilityPattern(API_URL).test('https://apiXreadex.test/reading/PG123')).toBe(false)
  })

  it('não guarda nenhuma rota pessoal da API', () => {
    const patterns = buildRuntimeCaching(API_URL).map((rule) => rule.urlPattern)

    for (const path of PERSONAL_PATHS) {
      expect(patterns.some((pattern) => pattern.test(`${API_URL}${path}`))).toBe(false)
    }
  })

  it('guarda capas do Project Gutenberg', () => {
    const patterns = buildRuntimeCaching(API_URL).map((rule) => rule.urlPattern)

    expect(patterns.some((pattern) => pattern.test('https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg'))).toBe(true)
  })
})
