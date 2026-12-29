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
import { apiResponse, viewMountOptions } from '@/testing/viewTestKit'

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
})
