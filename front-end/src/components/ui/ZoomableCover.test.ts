import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ZoomableCover from './ZoomableCover.vue'

const MEDIUM = 'https://www.gutenberg.org/cache/epub/1513/pg1513.cover.medium.jpg'
const LARGE = 'https://www.gutenberg.org/cache/epub/1513/images/cover.jpg'

const mountCover = (src: string | null = MEDIUM) =>
  mount(ZoomableCover, { props: { src, title: 'Romeo and Juliet', author: 'William Shakespeare' }, attachTo: document.body })

const enlargedImage = () => document.body.querySelector<HTMLImageElement>('[role="dialog"] img')

const openCover = async (wrapper: VueWrapper) => {
  await wrapper.get('button[aria-label="Ampliar a capa de Romeo and Juliet"]').trigger('click')
}

describe('ZoomableCover', () => {
  let wrapper: VueWrapper

  afterEach(() => {
    wrapper.unmount()
  })

  it('abre a capa em alta resolução com título e autor', async () => {
    wrapper = mountCover()

    await openCover(wrapper)

    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(enlargedImage()?.getAttribute('src')).toBe(LARGE)
    expect(enlargedImage()?.getAttribute('alt')).toBe('Capa ampliada de Romeo and Juliet')
    expect(dialog.textContent).toContain('William Shakespeare')
  })

  it('usa a capa original quando a de alta resolução não existe', async () => {
    wrapper = mountCover()
    await openCover(wrapper)

    enlargedImage()!.dispatchEvent(new Event('error'))
    await wrapper.vm.$nextTick()

    expect(enlargedImage()?.getAttribute('src')).toBe(MEDIUM)
  })

  it('avisa quando nenhuma versão da capa carrega', async () => {
    wrapper = mountCover()
    await openCover(wrapper)

    enlargedImage()!.dispatchEvent(new Event('error'))
    await wrapper.vm.$nextTick()
    enlargedImage()!.dispatchEvent(new Event('error'))
    await wrapper.vm.$nextTick()

    expect(enlargedImage()).toBeNull()
    expect(document.body.querySelector('[role="dialog"] [role="alert"]')?.textContent).toContain('Não foi possível carregar a capa')
  })

  it('fecha com Esc', async () => {
    wrapper = mountCover()
    await openCover(wrapper)

    document.body.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('não oferece ampliar um livro sem capa', () => {
    wrapper = mountCover(null)

    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.find('[role="img"]').exists()).toBe(true)
  })
})
