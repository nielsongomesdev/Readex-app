import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useFocusTrap } from './useFocusTrap'

const close = vi.fn()

const Drawer = defineComponent({
  setup() {
    const isOpen = ref(false)
    const container = ref<HTMLElement | null>(null)
    const { onKeydown } = useFocusTrap(container, isOpen, () => {
      close()
      isOpen.value = false
    })
    return () =>
      h('div', [
        h('button', { id: 'opener', onClick: () => (isOpen.value = true) }, 'Abrir menu'),
        isOpen.value
          ? h('div', { ref: container, role: 'dialog', onKeydown }, [
              h('button', { id: 'first' }, 'Fechar menu'),
              h('a', { id: 'last', href: '/perfil' }, 'Perfil'),
            ])
          : null,
      ])
  },
})

async function openDrawer() {
  const wrapper = mount(Drawer, { attachTo: document.body })
  const opener = wrapper.get('#opener')
  ;(opener.element as HTMLElement).focus()
  await opener.trigger('click')
  await nextTick()
  return wrapper
}

afterEach(() => {
  close.mockReset()
  document.body.innerHTML = ''
})

describe('useFocusTrap', () => {
  it('leva o foco para dentro do menu ao abrir', async () => {
    await openDrawer()
    expect(document.activeElement?.id).toBe('first')
  })

  it('fecha com Esc e devolve o foco ao botão que abriu', async () => {
    const wrapper = await openDrawer()
    await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    await nextTick()

    expect(close).toHaveBeenCalledTimes(1)
    expect(document.activeElement?.id).toBe('opener')
  })

  it('prende o Tab dentro do menu nos dois sentidos', async () => {
    const wrapper = await openDrawer()
    const dialog = wrapper.get('[role="dialog"]')

    ;(wrapper.get('#last').element as HTMLElement).focus()
    await dialog.trigger('keydown', { key: 'Tab' })
    expect(document.activeElement?.id).toBe('first')

    await dialog.trigger('keydown', { key: 'Tab', shiftKey: true })
    expect(document.activeElement?.id).toBe('last')
  })
})
