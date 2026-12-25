import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

vi.hoisted(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
})

import router from './index'
import PrivacyView from '../views/PrivacyView.vue'
import { TOKEN_STORAGE_KEY } from '../services/api'
import {
  PRIVACY_CONTACT_EMAIL,
  PRIVACY_CONTROLLER,
  privacyPolicySections,
} from '../content/privacyPolicy'

const PRIVACY_PATH = '/privacidade'

describe('política de privacidade', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('abre para visitante sem redirecionar para o login', async () => {
    await router.push(PRIVACY_PATH)

    expect(router.currentRoute.value.name).toBe('privacy')
  })

  it('abre para leitor logado sem redirecionar para o início', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'token-de-teste')
    await router.push('/login')
    await router.push(PRIVACY_PATH)

    expect(router.currentRoute.value.name).toBe('privacy')
  })

  it('rola até a seção quando o endereço tem âncora', async () => {
    await router.push(`${PRIVACY_PATH}#contato`)
    const current = router.currentRoute.value

    const position = await router.options.scrollBehavior?.(current, current, null)

    expect(position).toMatchObject({ el: '#contato' })
  })

  it('identifica o responsável e o contato', () => {
    expect(PRIVACY_CONTROLLER.trim()).not.toBe('')
    expect(PRIVACY_CONTACT_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/)
  })

  it('mostra todas as seções com âncoras únicas e o e-mail de contato', () => {
    const wrapper = mount(PrivacyView, { global: { plugins: [router] } })
    const ids = privacyPolicySections.map((section) => section.id)

    expect(new Set(ids).size).toBe(ids.length)
    for (const section of privacyPolicySections) {
      expect(wrapper.find(`#${section.id}`).text()).toContain(section.title)
      expect(wrapper.find(`a[href="#${section.id}"]`).exists()).toBe(true)
    }
    expect(wrapper.find(`a[href="mailto:${PRIVACY_CONTACT_EMAIL}"]`).exists()).toBe(true)
  })
})
