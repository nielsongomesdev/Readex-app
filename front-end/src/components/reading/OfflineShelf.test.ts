import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import OfflineShelf from './OfflineShelf.vue'
import type { OfflineBook } from '@/lib/offlineBooks'
import { offlineBooks } from '@/services/offlineLibrary'
import { useConfirm } from '@/composables/useConfirm'
import { clearSession, setSession } from '@/store/userStore'
import { offlineRecord, useMemoryOfflineStore } from '@/testing/offlineBookFixtures'
import { viewMountOptions } from '@/testing/viewTestKit'

const mountShelf = async () => {
  const wrapper = mount(OfflineShelf, { global: { stubs: { ...viewMountOptions.global.stubs, BookCover: true } } })
  await flushPromises()
  return wrapper
}

describe('lista de livros baixados na estante', () => {
  let records: Map<string, OfflineBook>

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    records = useMemoryOfflineStore()
    offlineBooks.value = []
  })

  afterEach(() => {
    vi.restoreAllMocks()
    clearSession()
  })

  it('não aparece sem livros baixados', async () => {
    const wrapper = await mountShelf()

    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('lista os livros baixados com título, autor e páginas', async () => {
    records.set('alice:PG1', offlineRecord('alice', 'PG1', '2026-12-30T10:00:00.000Z', 'Dom Casmurro'))
    records.set('alice:PG2', offlineRecord('alice', 'PG2', '2026-12-29T10:00:00.000Z', 'Papeis Avulsos'))

    const wrapper = await mountShelf()

    expect(wrapper.get('h2').text()).toBe('Baixados para ler offline')
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual([
      expect.stringContaining('Dom Casmurro'),
      expect.stringContaining('Papeis Avulsos'),
    ])
    expect(wrapper.text()).toContain('Machado de Assis')
    expect(wrapper.text()).toContain('10 páginas neste aparelho')
  })

  it('remove um livro pelo botão com nome acessível, depois de confirmar', async () => {
    records.set('alice:PG1', offlineRecord('alice', 'PG1'))
    const wrapper = await mountShelf()

    await wrapper.get('button[aria-label="Remover Dom Casmurro deste aparelho"]').trigger('click')
    expect(records.size).toBe(1)
    useConfirm().accept()
    await flushPromises()

    expect(records.size).toBe(0)
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('mantém o livro quando a remoção é cancelada', async () => {
    records.set('alice:PG1', offlineRecord('alice', 'PG1'))
    const wrapper = await mountShelf()

    await wrapper.get('button[aria-label="Remover Dom Casmurro deste aparelho"]').trigger('click')
    useConfirm().cancel()
    await flushPromises()

    expect(records.size).toBe(1)
    expect(wrapper.findAll('li')).toHaveLength(1)
  })
})
