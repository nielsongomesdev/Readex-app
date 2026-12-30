import { describe, expect, it, vi } from 'vitest'
import { RouterLinkStub, shallowMount } from '@vue/test-utils'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

import Sidebar from './Sidebar.vue'
import QuickPreferences from '../ui/QuickPreferences.vue'

const mountSidebar = (isMobile: boolean) =>
  shallowMount(Sidebar, { props: { isMobile }, global: { stubs: { RouterLink: RouterLinkStub }, renderStubDefaultSlot: true } })

const navDestinations = (wrapper: ReturnType<typeof mountSidebar>) => {
  const nav = wrapper.get('nav').element
  return wrapper
    .findAllComponents(RouterLinkStub)
    .filter((link) => nav.contains(link.element))
    .map((link) => link.props('to'))
}

describe('Sidebar', () => {
  it('mostra todos os destinos no computador', () => {
    const wrapper = mountSidebar(false)

    expect(navDestinations(wrapper)).toEqual(['/dashboard', '/estante', '/explorar', '/ai', '/comunidade', '/progresso', '/perfil', '/configuracoes'])
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Navegação principal')
    expect(wrapper.findComponent(QuickPreferences).exists()).toBe(true)
  })

  it('no celular mostra só o que a barra inferior não tem', () => {
    const wrapper = mountSidebar(true)

    expect(navDestinations(wrapper)).toEqual(['/comunidade', '/progresso', '/configuracoes'])
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Mais opções')
  })

  it('no celular deixa a aparência só no topo', () => {
    expect(mountSidebar(true).findComponent(QuickPreferences).exists()).toBe(false)
  })

  it('mantém a conta e a saída no menu do celular', () => {
    const wrapper = mountSidebar(true)

    expect(wrapper.find('button[aria-label="Sair da conta"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Fechar menu"]').exists()).toBe(true)
  })
})
