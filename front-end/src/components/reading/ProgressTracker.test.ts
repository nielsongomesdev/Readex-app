import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ProgressTracker from './ProgressTracker.vue'

const mountTracker = (currentPage: number, pageCount: number | null) =>
  mount(ProgressTracker, {
    props: { currentPage, pageCount, saving: false, isDirty: false, lastSavedAt: null },
    global: { stubs: { AppIcon: true } },
  })

const typePage = async (wrapper: ReturnType<typeof mountTracker>, value: string) => {
  const field = wrapper.get('input[type="number"]')
  await field.setValue(value)
  await field.trigger('change')
  return field.element as HTMLInputElement
}

const lastEmittedPage = (wrapper: ReturnType<typeof mountTracker>) => wrapper.emitted('update:currentPage')?.at(-1)

describe('ProgressTracker', () => {
  it('aceita a página digitada', async () => {
    const wrapper = mountTracker(10, 200)

    await typePage(wrapper, '42')

    expect(lastEmittedPage(wrapper)).toEqual([42])
  })

  it('mantém a página atual quando o campo é esvaziado', async () => {
    const wrapper = mountTracker(10, 200)

    const field = await typePage(wrapper, '')

    expect(lastEmittedPage(wrapper)).toEqual([10])
    expect(field.value).toBe('10')
  })

  it('limita ao total do livro e corrige o número mostrado', async () => {
    const wrapper = mountTracker(200, 200)

    const field = await typePage(wrapper, '999')

    expect(lastEmittedPage(wrapper)).toEqual([200])
    expect(field.value).toBe('200')
  })

  it('limita ao máximo aceito pelo servidor quando o livro não tem total de páginas', async () => {
    const wrapper = mountTracker(10, null)

    await typePage(wrapper, '5000000')

    expect(lastEmittedPage(wrapper)).toEqual([100000])
  })

  it('não promete atalhos de teclado que não existem', () => {
    expect(mountTracker(10, 200).text()).not.toContain('setas do teclado')
  })

  it('não passa de zero ao voltar páginas', async () => {
    const wrapper = mountTracker(4, 200)

    await wrapper.get('button[aria-label="Voltar 10 páginas"]').trigger('click')

    expect(lastEmittedPage(wrapper)).toEqual([0])
  })
})
