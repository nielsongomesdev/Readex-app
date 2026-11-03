import { beforeAll, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import TextReader from './TextReader.vue'

beforeAll(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

const pages = ['Primeira página com _ênfase_ no texto.', 'Segunda página.', 'Terceira e última página.']

const mountReader = (page: number) =>
  mount(TextReader, {
    props: { pages, page, title: 'Livro de teste' },
    global: { stubs: { ProgressBar: true } },
    attachTo: document.body,
  })

const buttonByLabel = (wrapper: ReturnType<typeof mountReader>, label: string) =>
  wrapper.findAll('button').find((button) => button.attributes('aria-label') === label)

describe('TextReader', () => {
  it('mostra a página atual e converte as marcas de ênfase em itálico', () => {
    const wrapper = mountReader(1)
    expect(wrapper.text()).toContain('Página 1 de 3')
    expect(wrapper.find('article em').text()).toBe('ênfase')
    expect(wrapper.find('article').text()).not.toContain('_')
    wrapper.unmount()
  })

  it('avança e volta de página pelos botões e pelo teclado', async () => {
    const wrapper = mountReader(2)
    await buttonByLabel(wrapper, 'Próxima página')!.trigger('click')
    expect(wrapper.emitted('update:page')?.[0]).toEqual([3])

    await buttonByLabel(wrapper, 'Página anterior')!.trigger('click')
    expect(wrapper.emitted('update:page')?.[1]).toEqual([1])

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(wrapper.emitted('update:page')?.[2]).toEqual([3])
    wrapper.unmount()
  })

  it('emite conclusão na última página', async () => {
    const wrapper = mountReader(3)
    await buttonByLabel(wrapper, 'Concluir leitura')!.trigger('click')
    expect(wrapper.emitted('finished')).toHaveLength(1)
    expect(wrapper.emitted('update:page')).toBeUndefined()
    wrapper.unmount()
  })
})
