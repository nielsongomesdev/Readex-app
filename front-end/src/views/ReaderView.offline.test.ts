import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { AxiosError } from 'axios'

const router = vi.hoisted(() => ({ push: vi.fn(), route: { params: { id: 'PG1' } } }))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: router.push }), useRoute: () => router.route }))

import ReaderView from './ReaderView.vue'
import TextReader from '@/components/reading/TextReader.vue'
import AppModal from '@/components/ui/AppModal.vue'
import { booksApi, catalogApi, type BookRecord } from '@/services/books'
import { shelfApi, type ShelfItem } from '@/services/shelf'
import { readingApi } from '@/services/reading'
import type { OfflineBook } from '@/lib/offlineBooks'
import { findPendingProgress, storePendingProgress } from '@/lib/pendingProgress'
import { useToast } from '@/composables/useToast'
import { clearSession, setSession } from '@/store/userStore'
import { OFFLINE_PAGE_COUNT, offlineRecord, useMemoryOfflineStore } from '@/testing/offlineBookFixtures'
import { apiResponse, viewMountOptions } from '@/testing/viewTestKit'

const BOOK_ID = 'PG1'
const AUTO_SAVE_WAIT_MS = 1300
const record: BookRecord = { id: BOOK_ID, title: 'Dom Casmurro', author: 'Machado de Assis', description: null, coverUrl: null, pageCount: OFFLINE_PAGE_COUNT }

const networkFailure = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK)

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

describe('ReaderView com livro baixado', () => {
  let records: Map<string, OfflineBook>
  let getVolume: MockInstance<typeof catalogApi.getVolume>
  let loadText: MockInstance<typeof readingApi.text>
  let availability: MockInstance<typeof readingApi.availability>
  let list: MockInstance<typeof shelfApi.list>
  let save: MockInstance<typeof shelfApi.save>
  const { toasts } = useToast()

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    records = useMemoryOfflineStore()
    records.set(`alice:${BOOK_ID}`, offlineRecord('alice', BOOK_ID))
    toasts.value = []
    getVolume = vi.spyOn(catalogApi, 'getVolume').mockRejectedValue(networkFailure())
    loadText = vi.spyOn(readingApi, 'text').mockRejectedValue(networkFailure())
    availability = vi.spyOn(readingApi, 'availability').mockRejectedValue(networkFailure())
    list = vi.spyOn(shelfApi, 'list').mockRejectedValue(networkFailure())
    save = vi.spyOn(shelfApi, 'save').mockRejectedValue(networkFailure())
    vi.spyOn(booksApi, 'register').mockRejectedValue(networkFailure())
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    clearSession()
  })

  it('abre o texto guardado no aparelho sem depender do servidor', async () => {
    const wrapper = await mountReader()

    expect(wrapper.findComponent(TextReader).props('pages')).toHaveLength(OFFLINE_PAGE_COUNT)
    expect(wrapper.text()).toContain('Dom Casmurro')
    expect(getVolume).not.toHaveBeenCalled()
    expect(loadText).not.toHaveBeenCalled()
    expect(availability).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('guarda o progresso no aparelho e avisa uma única vez, sem mensagem de erro', async () => {
    const wrapper = await mountReader()

    wrapper.findComponent(TextReader).vm.$emit('update:page', 4)
    await waitForAutoSave()
    wrapper.findComponent(TextReader).vm.$emit('update:page', 5)
    await waitForAutoSave()

    expect(findPendingProgress('alice', BOOK_ID)).toMatchObject({ status: 'Lendo', pagesRead: 5 })
    expect(toasts.value.map((toast) => toast.kind)).toEqual(['info'])
    expect(toasts.value[0]?.message).toBe('Sem conexão. O progresso fica salvo neste aparelho e sincroniza depois.')
    wrapper.unmount()
  })

  it('retoma do progresso que ficou guardado no aparelho', async () => {
    storePendingProgress('alice', { bookId: BOOK_ID, status: 'Lendo', pagesRead: 7, book: { id: BOOK_ID, title: 'Dom Casmurro', author: 'Machado de Assis' }, updatedAt: '2026-12-30T10:00:00.000Z' })

    const wrapper = await mountReader()

    expect(wrapper.findComponent(TextReader).props('page')).toBe(7)
    wrapper.unmount()
  })

  it('avança para o progresso do servidor quando ele está à frente', async () => {
    list.mockResolvedValue(apiResponse([shelfItem(8)]))

    const wrapper = await mountReader()

    expect(wrapper.findComponent(TextReader).props('page')).toBe(8)
    expect(save).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('não volta a página do leitor quando o servidor está atrás', async () => {
    storePendingProgress('alice', { bookId: BOOK_ID, status: 'Lendo', pagesRead: 7, book: { id: BOOK_ID, title: 'Dom Casmurro', author: 'Machado de Assis' }, updatedAt: '2026-12-30T10:00:00.000Z' })
    list.mockResolvedValue(apiResponse([shelfItem(3)]))

    const wrapper = await mountReader()

    expect(wrapper.findComponent(TextReader).props('page')).toBe(7)
    wrapper.unmount()
  })

  it('guarda a conclusão sem conexão e não anuncia o livro como já movido', async () => {
    const wrapper = await mountReader()

    wrapper.findComponent(TextReader).vm.$emit('update:page', OFFLINE_PAGE_COUNT)
    wrapper.findComponent(TextReader).vm.$emit('finished')
    await flushPromises()
    await waitForAutoSave()

    expect(findPendingProgress('alice', BOOK_ID)).toMatchObject({ status: 'Lido', pagesRead: OFFLINE_PAGE_COUNT })
    expect(wrapper.findComponent(AppModal).props('open')).toBe(false)
    expect(toasts.value.at(-1)?.message).toBe('Leitura concluída. Ela entra em “Lidos” quando a conexão voltar.')
    wrapper.unmount()
  })
})
