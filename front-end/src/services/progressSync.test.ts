import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { AxiosError } from 'axios'
import { booksApi, type BookPayload, type BookRecord } from './books'
import { shelfApi, type ShelfItem, type ShelfStatus } from './shelf'
import { saveProgress, syncPendingProgress } from './progressSync'
import { findPendingProgress, readPendingProgress, removePendingProgress, storePendingProgress } from '@/lib/pendingProgress'
import { clearSession, setSession } from '@/store/userStore'
import { apiResponse, deferred } from '@/testing/viewTestKit'

const BOOK_ID = 'PG1'
const book: BookPayload = { id: BOOK_ID, title: 'Dom Casmurro', author: 'Machado de Assis' }
const record: BookRecord = { id: BOOK_ID, title: 'Dom Casmurro', author: 'Machado de Assis', description: null, coverUrl: null, pageCount: 10 }

const shelfItem = (pagesRead: number, status: ShelfStatus = 'Lendo'): ShelfItem => ({
  id: 'shelf-1',
  userId: 'alice',
  bookId: BOOK_ID,
  status,
  pagesRead,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  book: record,
})

const networkFailure = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK)
const refusal = (status: number) =>
  new AxiosError('Falha', AxiosError.ERR_BAD_REQUEST, undefined, null, { status, statusText: '', data: {}, headers: {}, config: {} as never })
const validationFailure = () => refusal(400)
const NEWER_UPDATE = '2026-12-30T12:00:00.000Z'

const queue = (pagesRead: number, status: ShelfStatus = 'Lendo') =>
  storePendingProgress('alice', { bookId: BOOK_ID, status, pagesRead, book, updatedAt: '2026-12-30T10:00:00.000Z' })

describe('salvar progresso de leitura', () => {
  let register: MockInstance<typeof booksApi.register>
  let save: MockInstance<typeof shelfApi.save>
  let list: MockInstance<typeof shelfApi.list>

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    register = vi.spyOn(booksApi, 'register').mockResolvedValue(apiResponse(record))
    save = vi.spyOn(shelfApi, 'save').mockResolvedValue(apiResponse(shelfItem(0)))
    list = vi.spyOn(shelfApi, 'list').mockResolvedValue(apiResponse<ShelfItem[]>([]))
  })

  afterEach(() => {
    vi.restoreAllMocks()
    clearSession()
  })

  it('registra o livro e salva quando há conexão', async () => {
    const outcome = await saveProgress({ book, status: 'Lendo', pagesRead: 5, registered: false })

    expect(outcome).toBe('saved')
    expect(register).toHaveBeenCalledWith(book)
    expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lendo', pagesRead: 5 })
  })

  it('não registra de novo um livro já registrado', async () => {
    await saveProgress({ book, status: 'Lendo', pagesRead: 5, registered: true })

    expect(register).not.toHaveBeenCalled()
  })

  it('guarda no aparelho quando o servidor não responde', async () => {
    save.mockRejectedValue(networkFailure())

    const outcome = await saveProgress({ book, status: 'Lendo', pagesRead: 5, registered: true })

    expect(outcome).toBe('pending')
    expect(findPendingProgress('alice', BOOK_ID)).toMatchObject({ status: 'Lendo', pagesRead: 5, book })
  })

  it('guarda no aparelho sem chamar o servidor quando o navegador está offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    const outcome = await saveProgress({ book, status: 'Lido', pagesRead: 10, registered: true })

    expect(outcome).toBe('pending')
    expect(save).not.toHaveBeenCalled()
    expect(findPendingProgress('alice', BOOK_ID)?.status).toBe('Lido')
  })

  it('repassa o erro e não guarda nada quando o servidor recusa o progresso', async () => {
    save.mockRejectedValue(validationFailure())

    await expect(saveProgress({ book, status: 'Lendo', pagesRead: 5, registered: true })).rejects.toBeInstanceOf(AxiosError)
    expect(readPendingProgress('alice')).toEqual([])
  })

  it('descarta o pendente do livro depois de salvar no servidor', async () => {
    queue(3)

    await saveProgress({ book, status: 'Lendo', pagesRead: 5, registered: true })

    expect(readPendingProgress('alice')).toEqual([])
  })

  describe('sincronização do que ficou pendente', () => {
    it('envia o progresso pendente e esvazia a fila', async () => {
      queue(7)
      list.mockResolvedValue(apiResponse([shelfItem(2)]))

      await syncPendingProgress()

      expect(register).not.toHaveBeenCalled()
      expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lendo', pagesRead: 7 })
      expect(readPendingProgress('alice')).toEqual([])
    })

    it('registra o livro que ainda não está na estante', async () => {
      queue(7)

      await syncPendingProgress()

      expect(register).toHaveBeenCalledWith(book)
      expect(save).toHaveBeenCalledTimes(1)
    })

    it('não rebaixa o progresso quando o servidor está à frente', async () => {
      queue(4)
      list.mockResolvedValue(apiResponse([shelfItem(9)]))

      await syncPendingProgress()

      expect(save).not.toHaveBeenCalled()
      expect(readPendingProgress('alice')).toEqual([])
    })

    it('não reabre um livro que o servidor já tem como lido', async () => {
      queue(4)
      list.mockResolvedValue(apiResponse([shelfItem(10, 'Lido')]))

      await syncPendingProgress()

      expect(save).not.toHaveBeenCalled()
    })

    it('envia a conclusão mesmo com mais páginas registradas no servidor', async () => {
      queue(10, 'Lido')
      list.mockResolvedValue(apiResponse([shelfItem(10)]))

      await syncPendingProgress()

      expect(save).toHaveBeenCalledWith({ bookId: BOOK_ID, status: 'Lido', pagesRead: 10 })
    })

    it('mantém a fila quando o servidor continua fora do ar', async () => {
      queue(7)
      list.mockRejectedValue(networkFailure())

      await syncPendingProgress()

      expect(findPendingProgress('alice', BOOK_ID)?.pagesRead).toBe(7)
    })

    it('descarta o progresso que o servidor recusa para não travar a fila', async () => {
      queue(7)
      storePendingProgress('alice', { bookId: 'PG2', status: 'Lendo', pagesRead: 3, book: { ...book, id: 'PG2' }, updatedAt: '2026-12-30T11:00:00.000Z' })
      save.mockRejectedValueOnce(validationFailure())

      await syncPendingProgress()

      expect(save).toHaveBeenCalledTimes(2)
      expect(readPendingProgress('alice')).toEqual([])
    })

    it.each([429, 500, 502, 503])('mantém o progresso na fila quando o servidor responde %i', async (status) => {
      queue(7)
      save.mockRejectedValueOnce(refusal(status))

      await syncPendingProgress()

      expect(findPendingProgress('alice', BOOK_ID)?.pagesRead).toBe(7)
    })

    it('segue para o próximo livro quando um deles fica para depois', async () => {
      queue(7)
      storePendingProgress('alice', { bookId: 'PG2', status: 'Lendo', pagesRead: 3, book: { ...book, id: 'PG2' }, updatedAt: '2026-12-30T11:00:00.000Z' })
      save.mockRejectedValueOnce(refusal(503))

      await syncPendingProgress()

      expect(readPendingProgress('alice').map((entry) => entry.bookId)).toEqual([BOOK_ID])
    })

    it('não envia o pendente que foi salvo direto enquanto a sincronização esperava a estante', async () => {
      queue(8)
      const shelf = deferred<ReturnType<typeof apiResponse<ShelfItem[]>>>()
      list.mockReturnValueOnce(shelf.promise)

      const sync = syncPendingProgress()
      removePendingProgress('alice', BOOK_ID)
      shelf.resolve(apiResponse([shelfItem(5)]))
      await sync

      expect(save).not.toHaveBeenCalled()
    })

    it('preserva o progresso mais novo guardado durante o envio do antigo', async () => {
      queue(8)
      const sending = deferred<ReturnType<typeof apiResponse<ShelfItem>>>()
      save.mockReturnValueOnce(sending.promise)

      const sync = syncPendingProgress()
      await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1))
      storePendingProgress('alice', { bookId: BOOK_ID, status: 'Lendo', pagesRead: 12, book, updatedAt: NEWER_UPDATE })
      sending.resolve(apiResponse(shelfItem(8)))
      await sync

      expect(findPendingProgress('alice', BOOK_ID)?.pagesRead).toBe(12)
    })

    it('envia o salvamento direto só depois da sincronização em andamento', async () => {
      queue(8)
      const shelf = deferred<ReturnType<typeof apiResponse<ShelfItem[]>>>()
      list.mockReturnValueOnce(shelf.promise)

      const sync = syncPendingProgress()
      const direct = saveProgress({ book, status: 'Lendo', pagesRead: 12, registered: true })
      await Promise.resolve()
      expect(save).not.toHaveBeenCalled()

      shelf.resolve(apiResponse([shelfItem(5)]))
      await Promise.all([sync, direct])

      expect(save.mock.calls.map(([update]) => update.pagesRead)).toEqual([8, 12])
      expect(readPendingProgress('alice')).toEqual([])
    })

    it('reaproveita a sincronização em andamento em vez de enviar duas vezes', async () => {
      queue(7)

      await Promise.all([syncPendingProgress(), syncPendingProgress()])

      expect(list).toHaveBeenCalledTimes(1)
      expect(save).toHaveBeenCalledTimes(1)
    })

    it('não chama o servidor sem nada pendente', async () => {
      await syncPendingProgress()

      expect(list).not.toHaveBeenCalled()
    })

    it('não sincroniza sem sessão', async () => {
      queue(7)
      clearSession()

      await syncPendingProgress()

      expect(list).not.toHaveBeenCalled()
    })
  })
})
