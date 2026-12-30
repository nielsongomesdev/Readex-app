import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import InstallApp from './InstallApp.vue'
import { watchAppInstall } from '@/services/appInstall'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1'
const DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'

const useDevice = (userAgent: string) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
}

const dialog = () => document.body.querySelector('[role="dialog"]')

describe('InstallApp', () => {
  let wrapper: VueWrapper
  let stopWatching = () => {}

  afterEach(() => {
    wrapper.unmount()
    stopWatching()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('não aparece onde não dá para instalar', () => {
    useDevice(DESKTOP)
    stopWatching = watchAppInstall()
    wrapper = mount(InstallApp, { attachTo: document.body })

    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('no iPhone mostra o passo a passo de adicionar à tela de início', async () => {
    useDevice(IPHONE)
    stopWatching = watchAppInstall()
    wrapper = mount(InstallApp, { attachTo: document.body })

    await wrapper.get('button').trigger('click')

    const steps = [...(dialog()?.querySelectorAll('ol li') ?? [])].map((step) => step.textContent ?? '')
    expect(steps).toHaveLength(3)
    expect(steps[0]).toContain('Compartilhar')
    expect(steps[1]).toContain('Adicionar à Tela de Início')
  })

  it('com o aviso do navegador disponível, abre a instalação direto', async () => {
    useDevice(DESKTOP)
    stopWatching = watchAppInstall()
    const prompt = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: vi.fn().mockResolvedValue(undefined),
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    })
    window.dispatchEvent(prompt)
    wrapper = mount(InstallApp, { attachTo: document.body })

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(prompt.prompt).toHaveBeenCalledTimes(1)
    expect(dialog()).toBeNull()
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
