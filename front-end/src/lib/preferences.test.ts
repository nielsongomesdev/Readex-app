import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const stubMatchMedia = (matches: boolean) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

const loadPreferences = async () => {
  vi.resetModules()
  return import('./preferences')
}

describe('preferences', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
    document.documentElement.style.fontSize = ''
    document.head.innerHTML = '<meta name="theme-color" content="#FAF7F0">'
  })

  it('aplica tema escuro e tamanho da fonte ao documento e persiste a escolha', async () => {
    stubMatchMedia(false)
    const prefs = await loadPreferences()
    prefs.initPreferences()
    prefs.setTheme('dark')
    prefs.setFontScale('large')
    await nextTick()

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.fontSize).toBe('17.5px')
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#0E131F')
    expect(JSON.parse(localStorage.getItem('readex-prefs') ?? '{}')).toEqual({ theme: 'dark', fontScale: 'large' })
  })

  it('segue o sistema quando o tema está em "sistema"', async () => {
    stubMatchMedia(true)
    const prefs = await loadPreferences()
    prefs.initPreferences()
    expect(prefs.theme.value).toBe('system')
    expect(prefs.isDark.value).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('recupera a preferência salva e ignora valores inválidos', async () => {
    localStorage.setItem('readex-prefs', JSON.stringify({ theme: 'light', fontScale: 'gigante' }))
    stubMatchMedia(true)
    const prefs = await loadPreferences()
    expect(prefs.theme.value).toBe('light')
    expect(prefs.fontScale.value).toBe('medium')
  })
})
