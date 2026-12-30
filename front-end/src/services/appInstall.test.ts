import { afterEach, describe, expect, it, vi } from 'vitest'
import { installMode, promptInstall, watchAppInstall } from './appInstall'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'

const useDevice = (userAgent: string, standalone = false) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: standalone && query === '(display-mode: standalone)' }))
}

const installPrompt = (outcome: 'accepted' | 'dismissed') =>
  Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  })

describe('instalação do app', () => {
  let stopWatching = () => {}

  afterEach(() => {
    stopWatching()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('no iPhone orienta a instalação manual, porque o navegador não oferece o aviso', () => {
    useDevice(IPHONE)
    stopWatching = watchAppInstall()

    expect(installMode.value).toBe('manual-ios')
  })

  it('não oferece instalação quando o app já está aberto como instalado', () => {
    useDevice(IPHONE, true)
    stopWatching = watchAppInstall()

    expect(installMode.value).toBe('unavailable')
  })

  it('não oferece nada onde o navegador não permite instalar', () => {
    useDevice(ANDROID)
    stopWatching = watchAppInstall()

    expect(installMode.value).toBe('unavailable')
  })

  it('guarda o aviso do navegador e instala quando a pessoa aceita', async () => {
    useDevice(ANDROID)
    stopWatching = watchAppInstall()
    const prompt = installPrompt('accepted')

    window.dispatchEvent(prompt)

    expect(prompt.defaultPrevented).toBe(true)
    expect(installMode.value).toBe('prompt')
    expect(await promptInstall()).toBe(true)
    expect(prompt.prompt).toHaveBeenCalledTimes(1)
    expect(installMode.value).toBe('unavailable')
  })

  it('informa quando a pessoa recusa o aviso', async () => {
    useDevice(ANDROID)
    stopWatching = watchAppInstall()
    window.dispatchEvent(installPrompt('dismissed'))

    expect(await promptInstall()).toBe(false)
  })

  it('deixa de oferecer depois que o app é instalado', () => {
    useDevice(ANDROID)
    stopWatching = watchAppInstall()
    window.dispatchEvent(installPrompt('accepted'))

    window.dispatchEvent(new Event('appinstalled'))

    expect(installMode.value).toBe('unavailable')
  })
})
