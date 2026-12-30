import { afterEach, describe, expect, it, vi } from 'vitest'
import { canTranslateToPortuguese, createPageTranslator } from './pageTranslator'

const installTranslator = (overrides: Record<string, unknown> = {}) => {
  const translate = vi.fn(async (text: string) => `[pt] ${text}`)
  const destroy = vi.fn()
  const factory = {
    availability: vi.fn(async () => 'available'),
    create: vi.fn(async () => ({ translate, destroy })),
    ...overrides,
  }
  vi.stubGlobal('Translator', factory)
  return { factory, translate, destroy }
}

describe('tradutor de páginas do navegador', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('não oferece tradução em navegador sem tradutor embutido', async () => {
    expect(await canTranslateToPortuguese()).toBe(false)
  })

  it('oferece tradução quando o navegador traduz de inglês para português', async () => {
    const { factory } = installTranslator()

    expect(await canTranslateToPortuguese()).toBe(true)
    expect(factory.availability).toHaveBeenCalledWith({ sourceLanguage: 'en', targetLanguage: 'pt' })
  })

  it('oferece tradução quando o tradutor ainda precisa ser baixado', async () => {
    installTranslator({ availability: vi.fn(async () => 'downloadable') })

    expect(await canTranslateToPortuguese()).toBe(true)
  })

  it('não oferece tradução quando o aparelho não suporta', async () => {
    installTranslator({ availability: vi.fn(async () => 'unavailable') })

    expect(await canTranslateToPortuguese()).toBe(false)
  })

  it('não oferece tradução quando a consulta ao navegador falha', async () => {
    installTranslator({ availability: vi.fn(async () => Promise.reject(new Error('bloqueado'))) })

    expect(await canTranslateToPortuguese()).toBe(false)
  })

  it('traduz parágrafo por parágrafo e mantém a separação entre eles', async () => {
    const { translate } = installTranslator()
    const translator = await createPageTranslator(() => undefined)

    const translated = await translator.translatePage('First paragraph.\n\nSecond paragraph.')

    expect(translate).toHaveBeenCalledTimes(2)
    expect(translated).toBe('[pt] First paragraph.\n\n[pt] Second paragraph.')
  })

  it('informa o andamento do download do tradutor', async () => {
    const progress = vi.fn()
    installTranslator({
      create: vi.fn(async (options: { monitor: (monitor: { addEventListener: (type: string, listener: (event: { loaded: number }) => void) => void }) => void }) => {
        options.monitor({ addEventListener: (_type, listener) => listener({ loaded: 0.4 }) })
        return { translate: vi.fn(), destroy: vi.fn() }
      }),
    })

    await createPageTranslator(progress)

    expect(progress).toHaveBeenCalledWith(0.4)
  })

  it('libera o tradutor do navegador ao terminar', async () => {
    const { destroy } = installTranslator()
    const translator = await createPageTranslator(() => undefined)

    translator.release()

    expect(destroy).toHaveBeenCalledTimes(1)
  })

  it('falha ao criar o tradutor em navegador sem suporte', async () => {
    await expect(createPageTranslator(() => undefined)).rejects.toThrow()
  })
})
