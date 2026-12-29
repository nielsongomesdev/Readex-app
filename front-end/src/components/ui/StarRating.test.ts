import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import StarRating from './StarRating.vue'

const mountRating = (modelValue: number) =>
  mount(StarRating, {
    props: { modelValue, 'onUpdate:modelValue': (value: number) => wrapper.setProps({ modelValue: value }) },
    attachTo: document.body,
  })

let wrapper: ReturnType<typeof mountRating>

const star = (value: number) => wrapper.findAll('button')[value - 1]

describe('StarRating', () => {
  it('leva o foco para a estrela escolhida pelas setas', async () => {
    wrapper = mountRating(1)
    star(1)?.element.focus()

    await star(1)?.trigger('keydown', { key: 'ArrowRight' })

    expect(document.activeElement?.getAttribute('aria-label')).toBe('2 estrelas')
    expect(star(2)?.attributes('aria-checked')).toBe('true')
    wrapper.unmount()
  })

  it('mantém a nota escolhida pelo teclado ao confirmar com Enter', async () => {
    wrapper = mountRating(1)
    star(1)?.element.focus()

    await star(1)?.trigger('keydown', { key: 'ArrowRight' })
    await star(2)?.trigger('keydown', { key: 'ArrowRight' })
    ;(document.activeElement as HTMLButtonElement).click()
    await wrapper.vm.$nextTick()

    expect(wrapper.props('modelValue')).toBe(3)
    wrapper.unmount()
  })

  it('não passa dos limites da escala', async () => {
    wrapper = mountRating(5)

    await star(5)?.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.props('modelValue')).toBe(5)

    await wrapper.setProps({ modelValue: 1 })
    await star(1)?.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.props('modelValue')).toBe(1)
    wrapper.unmount()
  })
})
