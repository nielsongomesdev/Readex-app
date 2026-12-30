import { afterEach, describe, expect, it, vi } from 'vitest'
import { RouterLinkStub, flushPromises, mount } from '@vue/test-utils'
import FamousClassics from './FamousClassics.vue'
import { readingApi, type FamousClassic } from '@/services/reading'
import { apiResponse } from '@/testing/viewTestKit'

const classic = (id: string, title: string, language: string): FamousClassic => ({
  id,
  title,
  author: 'Autor',
  coverUrl: null,
  downloads: 1,
  categories: [],
  language,
})

const classics = [classic('PG55752', 'Dom Casmurro', 'pt'), classic('PG84', 'Frankenstein', 'en')]

const mountRow = async () => {
  const wrapper = mount(FamousClassics, { global: { stubs: { RouterLink: RouterLinkStub, BookCover: true } } })
  await flushPromises()
  return wrapper
}

describe('FamousClassics', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lista os clássicos na ordem recebida, cada um levando à página do livro', async () => {
    vi.spyOn(readingApi, 'famous').mockResolvedValue(apiResponse({ items: classics }))

    const wrapper = await mountRow()

    expect(wrapper.get('h2').text()).toBe('Clássicos famosos')
    expect(wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))).toEqual(['/livro/PG55752', '/livro/PG84'])
  })

  it('avisa quais obras estão em inglês', async () => {
    vi.spyOn(readingApi, 'famous').mockResolvedValue(apiResponse({ items: classics }))

    const cards = (await mountRow()).findAll('li')

    expect(cards[0]!.text()).not.toContain('Em inglês')
    expect(cards[1]!.text()).toContain('Em inglês')
  })

  it('mostra o carregamento enquanto a lista não chega', () => {
    vi.spyOn(readingApi, 'famous').mockReturnValue(new Promise(() => undefined))

    const wrapper = mount(FamousClassics, { global: { stubs: { RouterLink: RouterLinkStub, BookCover: true } } })

    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)
  })

  it.each([
    ['a lista vem vazia', () => Promise.resolve(apiResponse({ items: [] as FamousClassic[] }))],
    ['o servidor falha', () => Promise.reject(new Error('falha'))],
  ])('some sem deixar um título solto quando %s', async (_label, answer) => {
    vi.spyOn(readingApi, 'famous').mockImplementation(answer as typeof readingApi.famous)

    const wrapper = await mountRow()

    expect(wrapper.find('section').exists()).toBe(false)
  })
})
