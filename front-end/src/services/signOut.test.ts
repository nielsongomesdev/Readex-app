import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import { signOutConfirmation } from './signOut'
import { booksApi, type BookPayload, type BookRecord } from './books'
import { shelfApi, type ShelfItem } from './shelf'
import { storePendingProgress } from '@/lib/pendingProgress'
import { clearSession, setSession } from '@/store/userStore'
import { apiResponse } from '@/testing/viewTestKit'

const IMAGE = 'mascote.png'
const book: BookPayload = { id: 'PG1', title: 'Dom Casmurro', author: 'Machado de Assis' }
const record: BookRecord = { id: 'PG1', title: 'Dom Casmurro', author: 'Machado de Assis', description: null, coverUrl: null, pageCount: 10 }
const saved: ShelfItem = {
  id: 'shelf-1',
  userId: 'alice',
  bookId: 'PG1',
  status: 'Lendo',
  pagesRead: 7,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  book: record,
}

const queueProgress = () => storePendingProgress('alice', { bookId: 'PG1', status: 'Lendo', pagesRead: 7, book, updatedAt: '2026-12-30T10:00:00.000Z' })

describe('confirmação para sair da conta', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    vi.spyOn(booksApi, 'register').mockResolvedValue(apiResponse(record))
    vi.spyOn(shelfApi, 'save').mockResolvedValue(apiResponse(saved))
    vi.spyOn(shelfApi, 'list').mockResolvedValue(apiResponse<ShelfItem[]>([]))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    clearSession()
  })

  it('usa a mensagem comum quando não há progresso pendente', async () => {
    const confirmation = await signOutConfirmation(IMAGE)

    expect(confirmation).toMatchObject({ title: 'Sair da conta?', confirmLabel: 'Sair', tone: 'default', image: IMAGE })
    expect(shelfApi.list).not.toHaveBeenCalled()
  })

  it('envia o progresso pendente antes de perguntar e não alarma o leitor', async () => {
    queueProgress()

    const confirmation = await signOutConfirmation(IMAGE)

    expect(shelfApi.save).toHaveBeenCalledWith({ bookId: 'PG1', status: 'Lendo', pagesRead: 7 })
    expect(confirmation.confirmLabel).toBe('Sair')
  })

  it('avisa que o progresso será perdido quando não consegue enviar', async () => {
    queueProgress()
    vi.mocked(shelfApi.list).mockRejectedValue(new AxiosError('Network Error', AxiosError.ERR_NETWORK))

    const confirmation = await signOutConfirmation(IMAGE)

    expect(confirmation.message).toContain('ainda não foi enviado')
    expect(confirmation).toMatchObject({ confirmLabel: 'Sair mesmo assim', tone: 'danger' })
  })

  it('não prende o botão de sair quando o servidor demora a responder', async () => {
    vi.useFakeTimers()
    queueProgress()
    vi.mocked(shelfApi.list).mockReturnValue(new Promise(() => undefined))

    const pending = signOutConfirmation(IMAGE)
    await vi.advanceTimersByTimeAsync(4000)

    expect((await pending).confirmLabel).toBe('Sair mesmo assim')
  })
})
