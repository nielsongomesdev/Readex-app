import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'

const router = vi.hoisted(() => ({ replace: vi.fn(), route: { query: {} as Record<string, string> } }))

vi.mock('vue-router', () => ({ useRouter: () => ({ replace: router.replace }), useRoute: () => router.route }))

import ExploreView from './ExploreView.vue'
import { booksApi, catalogApi, type BookRecord, type CatalogSearchResult } from '@/services/books'
import { readingApi, type OpenLibraryBook, type OpenLibraryPage } from '@/services/reading'
import { apiResponse, deferred, viewMountOptions } from '@/testing/viewTestKit'

const SEARCH_DEBOUNCE_MS = 400

const searchResult = (title: string): CatalogSearchResult => ({
  totalItems: 1,
  items: [{ id: title, source: 'google', volumeInfo: { title, authors: ['Autora'] } }],
})

const classic = (id: string, title: string): OpenLibraryBook => ({ id, title, author: 'Autor', coverUrl: null, downloads: 1, categories: [] })

const libraryPage = (items: OpenLibraryBook[], page: number, hasMore: boolean): OpenLibraryPage => ({ items, page, hasMore, language: 'pt' })

const buttonByText = (wrapper: ReturnType<typeof shallowMount>, label: string) =>
  wrapper.findAll('button').find((button) => button.text() === label)

const mountExplore = async () => {
  const wrapper = shallowMount(ExploreView, viewMountOptions)
  await flushPromises()
  return wrapper
}

describe('ExploreView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    router.replace.mockClear()
    vi.spyOn(booksApi, 'list').mockResolvedValue(apiResponse<BookRecord[]>([]))
    vi.spyOn(readingApi, 'library').mockResolvedValue(apiResponse(libraryPage([], 1, false)))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('mantém os resultados do gênero escolhido depois de uma busca por texto', async () => {
    const search = vi.spyOn(catalogApi, 'search').mockResolvedValue(apiResponse(searchResult('Resultado da busca')))
    const wrapper = await mountExplore()

    await wrapper.find('input[type="search"]').setValue('abc')
    await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS)
    await flushPromises()
    expect(search).toHaveBeenLastCalledWith('abc', 24)

    search.mockResolvedValue(apiResponse(searchResult('Livro de fantasia')))
    await buttonByText(wrapper, 'Fantasia')?.trigger('click')
    await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS * 2)
    await flushPromises()

    expect(search).toHaveBeenLastCalledWith('subject:fantasy', 24)
    expect(wrapper.text()).toContain('Livros de Fantasia')
    expect(wrapper.text()).toContain('Livro de fantasia')
    expect(router.replace).toHaveBeenLastCalledWith({ query: {} })
  })

  it('descarta a resposta de uma busca que foi limpa antes de terminar', async () => {
    const pending = deferred<ReturnType<typeof apiResponse<CatalogSearchResult>>>()
    vi.spyOn(catalogApi, 'search').mockReturnValue(pending.promise)
    const wrapper = await mountExplore()

    await wrapper.find('input[type="search"]').setValue('abc')
    await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS)
    await wrapper.find('button[aria-label="Limpar busca"]').trigger('click')
    pending.resolve(apiResponse(searchResult('Resultado atrasado')))
    await flushPromises()

    expect(wrapper.text()).toContain('Livros no Readex')
    expect(wrapper.text()).not.toContain('Resultado atrasado')
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false)
  })

  it('mantém os clássicos já carregados e oferece nova tentativa quando a próxima página falha', async () => {
    const library = vi.mocked(readingApi.library)
    library.mockResolvedValueOnce(apiResponse(libraryPage([classic('PG1', 'Dom Casmurro')], 1, true)))
    const wrapper = await mountExplore()

    library.mockRejectedValueOnce(new Error('rede'))
    await buttonByText(wrapper, 'Ver mais clássicos')?.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Dom Casmurro')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)

    library.mockResolvedValueOnce(apiResponse(libraryPage([classic('PG2', 'O Alienista')], 2, false)))
    await buttonByText(wrapper, 'Tentar novamente')?.trigger('click')
    await flushPromises()

    expect(library).toHaveBeenLastCalledWith({ language: 'pt', page: 2 })
    expect(wrapper.text()).toContain('Dom Casmurro')
    expect(wrapper.text()).toContain('O Alienista')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  describe('idioma dos clássicos', () => {
    const languageOption = (wrapper: Awaited<ReturnType<typeof mountExplore>>, label: string) =>
      wrapper.findAll('[role="radio"]').find((option) => option.text() === label)!

    it('começa em português', async () => {
      const wrapper = await mountExplore()

      expect(languageOption(wrapper, 'Português').attributes('aria-checked')).toBe('true')
      expect(languageOption(wrapper, 'Inglês').attributes('aria-checked')).toBe('false')
      expect(readingApi.library).toHaveBeenCalledWith({ language: 'pt', page: 1 })
    })

    it('troca a lista pelos clássicos em inglês e avisa sobre a tradução', async () => {
      const library = vi.mocked(readingApi.library)
      library.mockResolvedValueOnce(apiResponse(libraryPage([classic('PG1', 'Dom Casmurro')], 1, false)))
      const wrapper = await mountExplore()

      library.mockResolvedValueOnce(apiResponse(libraryPage([classic('PG11', "Alice's Adventures in Wonderland")], 1, false)))
      await languageOption(wrapper, 'Inglês').trigger('click')
      await flushPromises()

      expect(library).toHaveBeenLastCalledWith({ language: 'en', page: 1 })
      expect(wrapper.text()).toContain("Alice's Adventures in Wonderland")
      expect(wrapper.text()).not.toContain('Dom Casmurro')
      expect(wrapper.text()).toContain('o leitor traduz a página para português')
      expect(languageOption(wrapper, 'Inglês').attributes('aria-checked')).toBe('true')
    })

    it('pede a próxima página no idioma escolhido', async () => {
      const library = vi.mocked(readingApi.library)
      const wrapper = await mountExplore()

      library.mockResolvedValueOnce(apiResponse(libraryPage([classic('PG11', 'Alice')], 1, true)))
      await languageOption(wrapper, 'Inglês').trigger('click')
      await flushPromises()
      await buttonByText(wrapper, 'Ver mais clássicos')?.trigger('click')
      await flushPromises()

      expect(library).toHaveBeenLastCalledWith({ language: 'en', page: 2 })
    })

    it('ignora a resposta atrasada do idioma anterior', async () => {
      const library = vi.mocked(readingApi.library)
      const slowPortuguese = deferred<ReturnType<typeof apiResponse<OpenLibraryPage>>>()
      library.mockReturnValueOnce(slowPortuguese.promise)
      const wrapper = await mountExplore()

      library.mockResolvedValueOnce(apiResponse(libraryPage([classic('PG11', 'Alice')], 1, false)))
      await languageOption(wrapper, 'Inglês').trigger('click')
      await flushPromises()
      slowPortuguese.resolve(apiResponse(libraryPage([classic('PG1', 'Dom Casmurro')], 1, false)))
      await flushPromises()

      expect(wrapper.text()).toContain('Alice')
      expect(wrapper.text()).not.toContain('Dom Casmurro')
    })
  })
})
