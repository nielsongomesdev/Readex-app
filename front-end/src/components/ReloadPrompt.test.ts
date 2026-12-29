import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

const sw = vi.hoisted(() => ({ updateServiceWorker: vi.fn(), state: null as null | { offlineReady: { value: boolean }; needRefresh: { value: boolean } } }))

vi.mock('virtual:pwa-register/vue', () => ({
  useRegisterSW: () => {
    sw.state = { offlineReady: ref(false), needRefresh: ref(false) }
    return { ...sw.state, updateServiceWorker: sw.updateServiceWorker }
  },
}))

import ReloadPrompt from './ReloadPrompt.vue'

const mountPrompt = () => mount(ReloadPrompt, { global: { stubs: { Transition: false, AppIcon: true } } })

describe('ReloadPrompt', () => {
  beforeEach(() => sw.updateServiceWorker.mockClear())

  it('fica oculto enquanto não há nada a avisar', () => {
    const wrapper = mountPrompt()

    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('pede confirmação antes de aplicar uma nova versão', async () => {
    const wrapper = mountPrompt()
    sw.state!.needRefresh.value = true
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Nova versão do Readex disponível.')
    expect(sw.updateServiceWorker).not.toHaveBeenCalled()

    await wrapper.findAll('button').find((button) => button.text() === 'Atualizar')?.trigger('click')

    expect(sw.updateServiceWorker).toHaveBeenCalledWith(true)
  })

  it('permite dispensar o aviso sem atualizar', async () => {
    const wrapper = mountPrompt()
    sw.state!.needRefresh.value = true
    await wrapper.vm.$nextTick()

    await wrapper.find('button[aria-label="Fechar aviso"]').trigger('click')

    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(sw.updateServiceWorker).not.toHaveBeenCalled()
  })
})
