import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'

const router = vi.hoisted(() => ({ push: vi.fn(), route: { params: { id: 'PG1' } } }))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: router.push }), useRoute: () => router.route }))

import ReaderView from './ReaderView.vue'
import TextReader from '@/components/reading/TextReader.vue'
import AppModal from '@/components/ui/AppModal.vue'
import ProgressTracker from '@/components/reading/ProgressTracker.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import { booksApi, catalogApi, type BookRecord, type CatalogVolume } from '@/services/books'
import { shelfApi, type ShelfItem } from '@/services/shelf'
import { readingApi, type ReadingAvailability, type ReadingText } from '@/services/reading'
import { readerPositionKey } from '@/lib/readerPosition'
import { logout, setSession } from '@/store/userStore'
import { apiResponse, deferred, viewMountOptions } from '@/testing/viewTestKit'

const BOOK_ID = 'PG1'
const LAST_PAGE = 10
const AUTO_SAVE_WAIT_MS = 1300

const volume: CatalogVolume = { id: BOOK_ID, source: 'local', volumeInfo: { title: 'Dom Casmurro', authors: ['Machado de Assis'] } }
const record: BookRecord = { id: BOOK_ID, title: 'Dom Casmurro', author: 'Machado de Assis', description: null, coverUrl: null, pageCount: LAST_PAGE }
const availability: ReadingAvailability = {
  kind: 'full',
  full: { provider: 'gutenberg', externalId: '1', pageCount: LAST_PAGE, title: 'Dom Casmurro' },
  external: {},
}
const text: ReadingText = { bookId: BOOK_ID, title: 'Dom Casmurro', pageCount: LAST_PAGE, pages: Array.from({ length: LAST_PAGE }, (_, index) => `Página ${index + 1}`) }

const shelfItem = (pagesRead: number): ShelfItem => ({
  id: 'shelf-1',
  userId: 'alice',
  bookId: BOOK_ID,
  status: 'Lendo',
  pagesRead,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  book: record,
})

const mountReader = async () => {
  const wrapper = shallowMount(ReaderView, viewMountOptions)
  await flushPromises()
  return wrapper
}

const waitForAutoSave = async () => {
  await vi.advanceTimersByTimeAsync(AUTO_SAVE_WAIT_MS)
  await flushPromises()
}

describe('ReaderView', () => {
  let save: MockInstance<typeof shelfApi.save>

  beforeEach(() => {
    router.route = { params: { id: BOOK_ID } }
    vi.useFakeTimers()
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    vi.spyOn(catalogApi, 'getVolume').mockResolvedValue(apiResponse(volume))
    vi.spyOn(booksApi, 'register').mockResolvedValue(apiResponse(record))
    vi.spyOn(shelfApi, 'list').mockResolvedValue(apiResponse<ShelfItem[]>([]))
    vi.spyOn(readingApi, 'availability').mockResolvedValue(apiResponse(availability))
    vi.spyOn(readingApi, 'text').mockResolvedValue(apiResponse(text))
    save = vi.spyOn(shelfApi, 'save').mockResolvedValue(apiResponse(shelfItem(0)))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    logout()
  })

  it('não conclui o livro sozinho ao chegar na última página', async () => {
    const wrapper = await mountReader()

    wrapper.findComponent(TextReader).vm.$emit('update:page', LAST_PAGE)
    await waitForAutoSave()

    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lendo', pagesRead: LAST_PAGE })
    expect(wrapper.findComponent(AppModal).props('open')).toBe(false)
    wrapper.unmount()
  })

  it('conclui o livro quando o leitor confirma o fim da leitura', async () => {
    const wrapper = await mountReader()

    wrapper.findComponent(TextReader).vm.$emit('update:page', LAST_PAGE)
    wrapper.findComponent(TextReader).vm.$emit('finished')
    await flushPromises()
    await waitForAutoSave()

    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lido', pagesRead: LAST_PAGE })
    expect(wrapper.findComponent(AppModal).props('open')).toBe(true)
    wrapper.unmount()
  })

  describe('livro sem texto no Readex', () => {
    const paperVolume: CatalogVolume = { ...volume, volumeInfo: { ...volume.volumeInfo, pageCount: LAST_PAGE } }

    beforeEach(() => {
      vi.mocked(catalogApi.getVolume).mockResolvedValue(apiResponse(paperVolume))
      vi.mocked(readingApi.availability).mockResolvedValue(apiResponse<ReadingAvailability>({ kind: 'none', external: {} }))
    })

    it('não conclui o livro sozinho quando o controle manual chega na última página', async () => {
      const wrapper = await mountReader()

      wrapper.findComponent(ProgressTracker).vm.$emit('update:currentPage', LAST_PAGE)
      await waitForAutoSave()

      expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lendo', pagesRead: LAST_PAGE })
      expect(wrapper.findComponent(AppModal).props('open')).toBe(false)
      wrapper.unmount()
    })

    it('conclui pelo botão de concluir do controle manual', async () => {
      const wrapper = await mountReader()

      wrapper.findComponent(ProgressTracker).vm.$emit('finish')
      await flushPromises()

      expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lido', pagesRead: LAST_PAGE })
      wrapper.unmount()
    })
  })

  describe('clássico em domínio público', () => {
    it('abre o texto direto, sem esperar a verificação de disponibilidade', async () => {
      const check = deferred<ReturnType<typeof apiResponse<ReadingAvailability>>>()
      vi.mocked(readingApi.availability).mockReturnValue(check.promise as ReturnType<typeof readingApi.availability>)

      const wrapper = await mountReader()

      expect(wrapper.findComponent(TextReader).exists()).toBe(true)
      expect(wrapper.findComponent(LoadingState).exists()).toBe(false)
      wrapper.unmount()
    })

    it('continua com o texto aberto quando a verificação falha', async () => {
      vi.mocked(readingApi.availability).mockRejectedValue(new Error('falha'))

      const wrapper = await mountReader()

      expect(wrapper.findComponent(TextReader).exists()).toBe(true)
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('falha ao verificar a disponibilidade', () => {
    it('mostra o motivo com nova tentativa em vez de dizer que o livro não é domínio público', async () => {
      router.route = { params: { id: 'livro-comum' } }
      vi.mocked(readingApi.availability).mockRejectedValueOnce(new Error('falha'))
      const wrapper = await mountReader()

      expect(wrapper.find('[role="alert"]').text()).toContain('registrar o progresso abaixo')
      expect(wrapper.text()).not.toContain('não é domínio público')

      await wrapper.findAll('button').find((button) => button.text() === 'Tentar novamente')!.trigger('click')
      await flushPromises()

      expect(wrapper.findComponent(TextReader).exists()).toBe(true)
      wrapper.unmount()
    })
  })

  it('mostra o título traduzido enquanto a tradução está ligada e volta ao original depois', async () => {
    const wrapper = await mountReader()
    const reader = wrapper.findComponent(TextReader)

    reader.vm.$emit('update:translatedTitle', 'Dom Casmurro traduzido')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Dom Casmurro traduzido')
    expect(wrapper.get('header').text()).toContain('Dom Casmurro traduzido')

    reader.vm.$emit('update:translatedTitle', null)
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Dom Casmurro')
    wrapper.unmount()
  })

  it('salva o progresso pendente ao sair do leitor', async () => {
    const wrapper = await mountReader()

    wrapper.findComponent(TextReader).vm.$emit('update:page', 4)
    await flushPromises()
    wrapper.unmount()
    await flushPromises()

    expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lendo', pagesRead: 4 })
  })

  it('reenvia a página mais nova quando ela muda durante um salvamento', async () => {
    const firstSave = deferred<ReturnType<typeof apiResponse<ShelfItem>>>()
    save.mockReturnValueOnce(firstSave.promise)
    const wrapper = await mountReader()

    wrapper.findComponent(TextReader).vm.$emit('update:page', 3)
    await waitForAutoSave()
    wrapper.findComponent(TextReader).vm.$emit('update:page', 5)
    await waitForAutoSave()
    expect(save).toHaveBeenCalledTimes(1)

    firstSave.resolve(apiResponse(shelfItem(3)))
    await flushPromises()

    expect(save).toHaveBeenCalledTimes(2)
    expect(save).toHaveBeenLastCalledWith({ bookId: BOOK_ID, status: 'Lendo', pagesRead: 5 })
    expect(wrapper.text()).toContain(`5 de ${LAST_PAGE} páginas`)
    wrapper.unmount()
  })

  it('não deixa um salvamento automático atrasado desfazer a conclusão', async () => {
    const wrapper = await mountReader()

    wrapper.findComponent(TextReader).vm.$emit('update:page', LAST_PAGE)
    await flushPromises()
    wrapper.findComponent(TextReader).vm.$emit('finished')
    await waitForAutoSave()

    expect(save.mock.calls.map(([payload]) => payload.status)).toEqual(['Lido'])
    wrapper.unmount()
  })

  it('retoma do progresso do servidor quando ele está à frente da posição local', async () => {
    localStorage.setItem(readerPositionKey('alice', BOOK_ID), '3')
    vi.mocked(shelfApi.list).mockResolvedValue(apiResponse([shelfItem(8)]))

    const wrapper = await mountReader()

    expect(wrapper.findComponent(TextReader).props('page')).toBe(8)
    wrapper.unmount()
  })

  it('ignora a posição local gravada por outra conta', async () => {
    localStorage.setItem(readerPositionKey('bruno', BOOK_ID), '9')

    const wrapper = await mountReader()

    expect(wrapper.findComponent(TextReader).props('page')).toBe(1)
    wrapper.unmount()
  })

  it('mostra erro com nova tentativa quando a estante não carrega', async () => {
    vi.mocked(shelfApi.list).mockRejectedValueOnce(new Error('rede'))

    const wrapper = await mountReader()

    expect(wrapper.findComponent(LoadingState).exists()).toBe(false)
    expect(wrapper.findComponent(TextReader).exists()).toBe(false)
    const retry = wrapper.findAll('button').find((button) => button.text() === 'Tentar novamente')
    expect(retry).toBeDefined()

    await retry?.trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(TextReader).exists()).toBe(true)
    wrapper.unmount()
  })
})
