import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, shallowMount } from '@vue/test-utils'

const router = vi.hoisted(() => ({ route: { params: { id: 'livro-1' } } }))

vi.mock('vue-router', () => ({ useRoute: () => router.route }))
vi.mock('@/services/ai', async (importOriginal) => {
  const { ref } = await import('vue')
  return {
    ...(await importOriginal<typeof import('@/services/ai')>()),
    useAiStatus: () => ({ status: ref(null), failed: ref(false), ready: Promise.resolve(null) }),
  }
})

import BookDetailsView from './BookDetailsView.vue'
import { booksApi, catalogApi, type BookRecord, type CatalogVolume } from '@/services/books'
import { shelfApi, type ShelfItem, type ShelfStatus } from '@/services/shelf'
import { reviewsApi, type Review } from '@/services/reviews'
import { readingApi, type ReadingAvailability } from '@/services/reading'
import { apiResponse, deferred, viewMountOptions } from '@/testing/viewTestKit'

const BOOK_ID = 'livro-1'
const PAGE_COUNT = 300

const volume: CatalogVolume = { id: BOOK_ID, source: 'google', volumeInfo: { title: 'Duna', authors: ['Frank Herbert'], pageCount: PAGE_COUNT } }
const record: BookRecord = { id: BOOK_ID, title: 'Duna', author: 'Frank Herbert', description: null, coverUrl: null, pageCount: PAGE_COUNT }
const noReading: ReadingAvailability = { kind: 'none', external: {} }

const shelfItem = (status: ShelfStatus, pagesRead: number): ShelfItem => ({
  id: 'shelf-1',
  userId: 'alice',
  bookId: BOOK_ID,
  status,
  pagesRead,
  createdAt: '2026-06-01T00:00:00.000Z',
  updatedAt: '2026-06-01T00:00:00.000Z',
  book: record,
})

const statusButton = (wrapper: ReturnType<typeof shallowMount>, status: ShelfStatus) =>
  wrapper.findAll('[aria-label="Status na estante"] button').find((button) => button.text() === status)

const mountDetails = async () => {
  const wrapper = shallowMount(BookDetailsView, viewMountOptions)
  await flushPromises()
  return wrapper
}

describe('BookDetailsView', () => {
  beforeEach(() => {
    router.route = reactive({ params: { id: BOOK_ID } })
    vi.spyOn(catalogApi, 'getVolume').mockResolvedValue(apiResponse(volume))
    vi.spyOn(booksApi, 'register').mockResolvedValue(apiResponse(record))
    vi.spyOn(shelfApi, 'list').mockResolvedValue(apiResponse<ShelfItem[]>([]))
    vi.spyOn(shelfApi, 'save').mockResolvedValue(apiResponse(shelfItem('Lendo', 120)))
    vi.spyOn(reviewsApi, 'list').mockResolvedValue(apiResponse<Review[]>([]))
    vi.spyOn(readingApi, 'availability').mockResolvedValue(apiResponse(noReading))
  })

  afterEach(() => vi.restoreAllMocks())

  describe('aviso de leitura', () => {
    const pendingCheck = () => {
      const check = deferred<ReturnType<typeof apiResponse<ReadingAvailability>>>()
      vi.mocked(readingApi.availability).mockReturnValue(check.promise as ReturnType<typeof readingApi.availability>)
      return check
    }

    it('mostra um clássico em domínio público como leitura completa sem esperar a verificação', async () => {
      router.route = reactive({ params: { id: 'PG11' } })
      pendingCheck()

      const wrapper = await mountDetails()

      expect(wrapper.text()).toContain('Leitura completa no Readex')
      expect(wrapper.text()).toContain('Ler no Readex')
      expect(wrapper.text()).not.toContain('Verificando se dá para ler aqui')
    })

    it('mantém o clássico como leitura completa quando a verificação falha', async () => {
      router.route = reactive({ params: { id: 'PG11' } })
      vi.mocked(readingApi.availability).mockRejectedValue(new Error('falha'))

      const wrapper = await mountDetails()

      expect(wrapper.text()).toContain('Leitura completa no Readex')
    })

    it('verifica os outros livros antes de dizer se dá para ler', async () => {
      const check = pendingCheck()
      const wrapper = await mountDetails()

      expect(wrapper.text()).toContain('Verificando se dá para ler aqui')

      check.resolve(apiResponse(noReading))
      await flushPromises()

      expect(wrapper.text()).toContain('Registre sua leitura')
    })
  })

  it('recarrega estante, resenhas e leitura ao tentar de novo depois de uma falha', async () => {
    vi.mocked(catalogApi.getVolume).mockRejectedValueOnce(new Error('timeout'))
    const wrapper = await mountDetails()
    expect(shelfApi.list).not.toHaveBeenCalled()

    await wrapper.findAll('button').find((button) => button.text() === 'Tentar novamente')?.trigger('click')
    await flushPromises()

    expect(catalogApi.getVolume).toHaveBeenCalledTimes(2)
    expect(shelfApi.list).toHaveBeenCalledTimes(1)
    expect(reviewsApi.list).toHaveBeenCalledTimes(1)
    expect(readingApi.availability).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Duna')
  })

  it('não regrava a estante ao clicar no status que já está ativo', async () => {
    vi.mocked(shelfApi.list).mockResolvedValue(apiResponse([shelfItem('Lido', PAGE_COUNT)]))
    const wrapper = await mountDetails()

    await statusButton(wrapper, 'Lido')?.trigger('click')
    await flushPromises()
    expect(shelfApi.save).not.toHaveBeenCalled()

    await statusButton(wrapper, 'Lendo')?.trigger('click')
    await flushPromises()
    expect(shelfApi.save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lendo', pagesRead: PAGE_COUNT })
  })

  it('não busca um livro sem id quando a rota muda para outra página', async () => {
    const wrapper = await mountDetails()

    router.route.params.id = ''
    await flushPromises()

    expect(catalogApi.getVolume).toHaveBeenCalledTimes(1)
    expect(catalogApi.getVolume).toHaveBeenCalledWith(BOOK_ID)
    wrapper.unmount()
  })

  describe('tradução dos textos em inglês', () => {
    const ENGLISH_SYNOPSIS =
      'The story of the captain and his ship. It was the whale that had taken his leg, and the crew was not ready for the hunt.'
    const englishVolume: CatalogVolume = {
      id: BOOK_ID,
      source: 'google',
      volumeInfo: {
        title: 'Moby Dick; Or, The Whale',
        authors: ['Herman Melville'],
        description: ENGLISH_SYNOPSIS,
        categories: ['Adventure stories', 'Sea stories'],
      },
    }
    const genreTags = (wrapper: ReturnType<typeof shallowMount>) => wrapper.findAll('section .rounded-full.border').map((tag) => tag.text())
    const genreInfo = (wrapper: ReturnType<typeof shallowMount>) => wrapper.get('[aria-labelledby="info-title"]').text()
    const translationNotice = (wrapper: ReturnType<typeof shallowMount>) =>
      wrapper.findAll('[role="status"]').find((status) => status.text().includes('Tradução automática'))
    const review = (id: string, comment: string): Review => ({
      id,
      userId: `leitor-${id}`,
      bookId: BOOK_ID,
      rating: 5,
      comment,
      createdAt: '2026-06-01T00:00:00.000Z',
      updatedAt: '2026-06-01T00:00:00.000Z',
    })
    const translateButton = (wrapper: ReturnType<typeof shallowMount>, label: string) =>
      wrapper.findAll('button').find((button) => button.text() === label)

    const stubTranslator = (translate: (text: string) => Promise<string>) =>
      vi.stubGlobal('Translator', {
        availability: async () => 'available',
        create: async () => ({ translate, destroy: () => undefined }),
      })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('traduz título, sinopse e etiquetas e volta ao original', async () => {
      stubTranslator(async (text) => `PT: ${text}`)
      vi.mocked(catalogApi.getVolume).mockResolvedValue(apiResponse(englishVolume))
      const wrapper = await mountDetails()

      await translateButton(wrapper, 'Traduzir')!.trigger('click')
      await flushPromises()

      expect(wrapper.get('section h2').text()).toBe('PT: Moby Dick; Or, The Whale')
      expect(wrapper.get('[aria-labelledby="synopsis-title"]').text()).toContain(`PT: ${ENGLISH_SYNOPSIS}`)
      expect(translationNotice(wrapper)).toBeDefined()
      expect(genreTags(wrapper)).toEqual(['PT: Adventure stories', 'PT: Sea stories'])
      expect(genreInfo(wrapper)).toContain('PT: Adventure stories')

      await translateButton(wrapper, 'Ver original')!.trigger('click')

      expect(wrapper.get('section h2').text()).toBe('Moby Dick; Or, The Whale')
      expect(wrapper.get('[aria-labelledby="synopsis-title"]').text()).toContain(ENGLISH_SYNOPSIS)
      expect(translationNotice(wrapper)).toBeUndefined()
      expect(genreTags(wrapper)).toEqual(['Adventure stories', 'Sea stories'])
      wrapper.unmount()
    })

    it('traduz as resenhas em inglês e deixa as em português como estão', async () => {
      const englishComment = 'It was the best book that I had read this year, and the ending was not what you would expect.'
      const portugueseComment = 'Um dos melhores livros que li, com uma história que não sai da cabeça por um bom tempo.'
      stubTranslator(async (text) => `PT: ${text}`)
      vi.mocked(catalogApi.getVolume).mockResolvedValue(apiResponse(englishVolume))
      vi.mocked(reviewsApi.list).mockResolvedValue(apiResponse([review('1', englishComment), review('2', portugueseComment)]))
      const wrapper = await mountDetails()

      await translateButton(wrapper, 'Traduzir')!.trigger('click')
      await flushPromises()

      const comments = wrapper.findAll('article p.leading-relaxed').map((comment) => comment.text())
      expect(comments).toEqual([`PT: ${englishComment}`, portugueseComment])
      wrapper.unmount()
    })

    it('oferece tradução quando só uma resenha está em inglês', async () => {
      stubTranslator(async (text) => `PT: ${text}`)
      vi.mocked(reviewsApi.list).mockResolvedValue(
        apiResponse([review('1', 'It was the best book that I had read this year, and the ending was not what you would expect.')]),
      )
      const wrapper = await mountDetails()

      await translateButton(wrapper, 'Traduzir')!.trigger('click')
      await flushPromises()

      expect(wrapper.get('section h2').text()).toBe('Duna')
      expect(wrapper.get('article p.leading-relaxed').text()).toMatch(/^PT: It was the best book/)
      wrapper.unmount()
    })

    it('mantém o original quando a tradução falha', async () => {
      stubTranslator(async () => {
        throw new Error('modelo indisponível')
      })
      vi.mocked(catalogApi.getVolume).mockResolvedValue(apiResponse(englishVolume))
      const wrapper = await mountDetails()

      await translateButton(wrapper, 'Traduzir')!.trigger('click')
      await flushPromises()

      expect(wrapper.get('section h2').text()).toBe('Moby Dick; Or, The Whale')
      expect(translateButton(wrapper, 'Traduzir')).toBeDefined()
      wrapper.unmount()
    })

    it('não oferece tradução para livro em português', async () => {
      stubTranslator(async (text) => text)
      const portugueseVolume: CatalogVolume = {
        ...englishVolume,
        volumeInfo: {
          title: 'Dom Casmurro',
          authors: ['Machado de Assis'],
          description: 'A história de um homem que não sabe se a mulher o traiu com um amigo, em uma narrativa de ciúme e de dúvida.',
        },
      }
      vi.mocked(catalogApi.getVolume).mockResolvedValue(apiResponse(portugueseVolume))
      const wrapper = await mountDetails()

      expect(translateButton(wrapper, 'Traduzir')).toBeUndefined()
      wrapper.unmount()
    })

    it('não oferece tradução quando o navegador não tem tradutor', async () => {
      vi.mocked(catalogApi.getVolume).mockResolvedValue(apiResponse(englishVolume))
      const wrapper = await mountDetails()

      expect(translateButton(wrapper, 'Traduzir')).toBeUndefined()
      wrapper.unmount()
    })
  })
})
