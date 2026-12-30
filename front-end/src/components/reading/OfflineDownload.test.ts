import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import OfflineDownload from './OfflineDownload.vue'
import { offlineBookStore, type OfflineBook } from '@/lib/offlineBooks'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'
import { clearSession, setSession } from '@/store/userStore'
import { offlineAvailability, offlineRecord, offlineSummary, offlineText, useMemoryOfflineStore } from '@/testing/offlineBookFixtures'

const BOOK_ID = 'PG1'

const mountDownload = async () => {
  const wrapper = mount(OfflineDownload, {
    props: { book: offlineSummary(BOOK_ID), text: offlineText(BOOK_ID), availability: offlineAvailability() },
  })
  await flushPromises()
  return wrapper
}

const answerConfirmation = async (accepted: boolean) => {
  const dialog = useConfirm()
  const question = dialog.state.value
  if (accepted) dialog.accept()
  else dialog.cancel()
  await flushPromises()
  return question
}

describe('botão de baixar para ler offline', () => {
  let records: Map<string, OfflineBook>
  const { toasts } = useToast()

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    records = useMemoryOfflineStore()
    toasts.value = []
  })

  afterEach(() => {
    vi.restoreAllMocks()
    clearSession()
  })

  it('oferece o download de um livro que não está no aparelho', async () => {
    const wrapper = await mountDownload()

    expect(wrapper.get('button').text()).toBe('Baixar para ler offline')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('baixa o livro e passa a oferecer a remoção', async () => {
    const wrapper = await mountDownload()

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(records.get(`alice:${BOOK_ID}`)?.text.pages).toHaveLength(10)
    expect(wrapper.get('button').attributes('aria-label')).toBe('Remover do aparelho')
    expect(wrapper.get('[role="status"]').text()).toBe('Disponível offline')
    expect(toasts.value.at(-1)?.kind).toBe('success')
  })

  it('reconhece um livro já baixado ao abrir', async () => {
    records.set(`alice:${BOOK_ID}`, offlineRecord('alice', BOOK_ID))

    const wrapper = await mountDownload()

    expect(wrapper.get('button').text()).toBe('Remover')
  })

  it('pede confirmação e remove o livro do aparelho', async () => {
    records.set(`alice:${BOOK_ID}`, offlineRecord('alice', BOOK_ID))
    const wrapper = await mountDownload()

    await wrapper.get('button').trigger('click')
    const question = await answerConfirmation(true)

    expect(question).toMatchObject({ title: 'Remover do aparelho?', confirmLabel: 'Remover', tone: 'danger' })
    expect(question?.message).toContain('Dom Casmurro')
    expect(records.size).toBe(0)
    expect(wrapper.get('button').text()).toBe('Baixar para ler offline')
  })

  it('mantém o livro quando a remoção é cancelada', async () => {
    records.set(`alice:${BOOK_ID}`, offlineRecord('alice', BOOK_ID))
    const wrapper = await mountDownload()

    await wrapper.get('button').trigger('click')
    await answerConfirmation(false)

    expect(records.size).toBe(1)
    expect(wrapper.get('button').text()).toBe('Remover')
  })

  it('avisa quando o aparelho não deixa guardar o livro', async () => {
    vi.mocked(offlineBookStore.put).mockRejectedValue(new Error('sem espaço'))
    const wrapper = await mountDownload()

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.get('button').text()).toBe('Baixar para ler offline')
    expect(toasts.value.at(-1)).toMatchObject({ kind: 'error', message: 'Não foi possível usar o armazenamento deste aparelho.' })
  })
})
