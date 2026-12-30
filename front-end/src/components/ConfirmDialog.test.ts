import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ConfirmDialog from './ConfirmDialog.vue'
import { useConfirm } from '../composables/useConfirm'
import { removeOfflineConfirmation } from '../services/offlineLibrary'

const dialog = () => document.body.querySelector('[role="alertdialog"], [role="dialog"]')

describe('ConfirmDialog', () => {
  let wrapper: VueWrapper

  afterEach(() => {
    useConfirm().cancel()
    wrapper.unmount()
  })

  it('mostra o mascote ao confirmar a remoção de um livro do aparelho', async () => {
    wrapper = mount(ConfirmDialog, { attachTo: document.body })

    void useConfirm().confirm(removeOfflineConfirmation('Papéis Avulsos'))
    await nextTick()

    expect(dialog()?.textContent).toContain('Remover do aparelho?')
    expect(dialog()?.querySelector('img')?.getAttribute('src')).toBeTruthy()
  })

  it('não deixa um círculo vazio quando o aviso não tem imagem', async () => {
    wrapper = mount(ConfirmDialog, { attachTo: document.body })

    void useConfirm().confirm({ title: 'Continuar?', message: 'Sem imagem.' })
    await nextTick()

    expect(dialog()?.querySelector('img')).toBeNull()
    expect(dialog()?.querySelector('.rounded-full')).toBeNull()
  })
})
