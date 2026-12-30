import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'

const ai = vi.hoisted(() => ({ translationEnabled: true, translate: vi.fn() }))
vi.mock('./ai', () => ({
  aiApi: { translate: ai.translate },
  hasAiFeature: (feature: string) => feature === 'translation' && ai.translationEnabled,
  useAiStatus: () => ({ ready: Promise.resolve(null) }),
}))

import { canTranslateToPortuguese, createPageTranslator, translationFailureMessage } from './pageTranslator'
import { clearSession, setSession } from '@/store/userStore'

const serverAnswers = (prefix = 'PT: ') =>
  ai.translate.mockImplementation(async (texts: string[]) => ({ data: { translations: texts.map((text) => `${prefix}${text}`) } }))

const apiFailure = (status: number, error: string) =>
  new AxiosError('falha', 'ERR_BAD_RESPONSE', undefined, undefined, { status, data: { error } } as AxiosResponse)

describe('tradução pelo servidor quando o aparelho não traduz', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    ai.translationEnabled = true
    ai.translate.mockReset()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
  })

  afterEach(() => {
    clearSession()
    vi.unstubAllGlobals()
  })

  it('oferece tradução no celular quando a IA do servidor está ligada', async () => {
    expect(await canTranslateToPortuguese()).toBe(true)
  })

  it('não oferece tradução com a IA desligada nem para quem não entrou na conta', async () => {
    ai.translationEnabled = false
    expect(await canTranslateToPortuguese()).toBe(false)

    ai.translationEnabled = true
    clearSession()
    expect(await canTranslateToPortuguese()).toBe(false)
  })

  it('traduz a página inteira em um único pedido, mantendo os parágrafos', async () => {
    serverAnswers()
    const translator = await createPageTranslator(() => undefined)

    expect(translator.source).toBe('server')
    expect(await translator.translatePage('First paragraph.\n\nSecond paragraph.')).toBe('PT: First paragraph.\n\nSecond paragraph.')
    expect(ai.translate).toHaveBeenCalledTimes(1)
  })

  it('junta vários textos curtos no mesmo pedido e divide os longos', async () => {
    serverAnswers()
    const translator = await createPageTranslator(() => undefined)
    const synopsis = 'a'.repeat(5990)
    const review = 'b'.repeat(3000)

    const translated = await translator.translateTexts(['Moby Dick', 'Sea stories', synopsis, review])

    expect(ai.translate.mock.calls.map(([texts]) => texts.length)).toEqual([2, 1, 1])
    expect(translated).toEqual(['PT: Moby Dick', 'PT: Sea stories', `PT: ${synopsis}`, `PT: ${review}`])
  })

  it('mantém o original do texto que o servidor devolver vazio', async () => {
    ai.translate.mockResolvedValue({ data: { translations: ['Histórias do mar', ''] } })
    const translator = await createPageTranslator(() => undefined)

    expect(await translator.translateTexts(['Sea stories', 'Whales'])).toEqual(['Histórias do mar', 'Whales'])
  })

  it('usa o servidor quando o tradutor do aparelho não consegue iniciar', async () => {
    serverAnswers()
    vi.stubGlobal('Translator', {
      availability: async () => 'downloadable',
      create: async () => {
        throw new Error('download bloqueado')
      },
    })

    const translator = await createPageTranslator(() => undefined)

    expect(translator.source).toBe('server')
  })

  it('usa o servidor quando o tradutor do aparelho nunca responde', async () => {
    vi.useFakeTimers()
    const create = vi.fn()
    vi.stubGlobal('Translator', { availability: () => new Promise<string>(() => undefined), create })

    const offered = canTranslateToPortuguese()
    await vi.advanceTimersByTimeAsync(3000)
    expect(await offered).toBe(true)

    const translator = await createPageTranslator(() => undefined)
    vi.useRealTimers()

    expect(translator.source).toBe('server')
    expect(create).not.toHaveBeenCalled()
  })

  it('prefere o tradutor do aparelho quando ele existe, sem gastar a IA', async () => {
    vi.stubGlobal('Translator', {
      availability: async () => 'available',
      create: async () => ({ translate: async (text: string) => `[pt] ${text}` }),
    })

    const translator = await createPageTranslator(() => undefined)

    expect(translator.source).toBe('device')
    expect(await translator.translateTexts(['Sea stories'])).toEqual(['[pt] Sea stories'])
    expect(ai.translate).not.toHaveBeenCalled()
  })
})

describe('aviso quando a tradução falha', () => {
  it('explica o motivo vindo do servidor e aponta a tradução do navegador', () => {
    const message = translationFailureMessage(apiFailure(429, 'O limite de traduções pela IA de hoje foi atingido.'))

    expect(message).toContain('O limite de traduções pela IA de hoje foi atingido.')
    expect(message).toContain('use a opção "Traduzir" no menu do navegador')
  })

  it('não mostra detalhes técnicos de uma falha do aparelho', () => {
    const message = translationFailureMessage(new Error('Translator unavailable'))

    expect(message).not.toContain('Translator unavailable')
    expect(message).toContain('Não foi possível traduzir agora.')
  })
})
