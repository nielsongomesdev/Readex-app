import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { followBack, followerNotices, markFollowerNoticesSeen, unseenFollowers, watchFollowerNotices } from './followerNotices'
import { usersApi, type FollowerNotice, type RecentFollowers } from './users'

const notice = (id: string, followedAt: string, unseen: boolean): FollowerNotice => ({
  follower: { id, name: `Leitor ${id}`, handle: null, bio: null, avatarUrl: null, createdAt: '2026-01-01T00:00:00.000Z' },
  followedAt,
  unseen,
  followedBack: false,
})

const NEWEST = '2026-12-30T12:00:00.000Z'
const RECENT: RecentFollowers = {
  unseenCount: 1,
  followers: [notice('bruno', NEWEST, true), notice('carla', '2026-12-20T12:00:00.000Z', false)],
}

const answerWith = (data: RecentFollowers) =>
  vi.spyOn(usersApi, 'recentFollowers').mockResolvedValue({ data } as Awaited<ReturnType<typeof usersApi.recentFollowers>>)

const setVisibility = (state: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('avisos de novos seguidores', () => {
  let stop: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    stop = () => undefined
  })

  afterEach(() => {
    stop()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('carrega os avisos ao começar a acompanhar', async () => {
    answerWith(RECENT)

    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    expect(unseenFollowers.value).toBe(1)
    expect(followerNotices.value.map((item) => item.follower.id)).toEqual(['bruno', 'carla'])
  })

  it('busca de novo a cada minuto e quando a aba volta a ficar visível', async () => {
    const request = answerWith(RECENT)
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    await vi.advanceTimersByTimeAsync(60_000)
    expect(request).toHaveBeenCalledTimes(2)

    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(request).toHaveBeenCalledTimes(2)

    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('mantém os avisos atuais quando a busca falha', async () => {
    answerWith(RECENT)
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    vi.spyOn(usersApi, 'recentFollowers').mockRejectedValue(new Error('sem rede'))
    await vi.advanceTimersByTimeAsync(60_000)

    expect(unseenFollowers.value).toBe(1)
    expect(followerNotices.value).toHaveLength(2)
  })

  it('marca como vistos até o aviso mais recente e zera o contador na hora', async () => {
    answerWith(RECENT)
    const markSeen = vi.spyOn(usersApi, 'markFollowersSeen').mockResolvedValue({} as Awaited<ReturnType<typeof usersApi.markFollowersSeen>>)
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    const marking = markFollowerNoticesSeen()

    expect(unseenFollowers.value).toBe(0)
    await marking
    expect(markSeen).toHaveBeenCalledWith(NEWEST)
    expect(followerNotices.value[0]?.unseen).toBe(true)
  })

  it('não chama a API quando não há aviso novo', async () => {
    answerWith({ ...RECENT, unseenCount: 0 })
    const markSeen = vi.spyOn(usersApi, 'markFollowersSeen')
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    await markFollowerNoticesSeen()

    expect(markSeen).not.toHaveBeenCalled()
  })

  it('marca o aviso como seguido de volta depois de seguir', async () => {
    answerWith(RECENT)
    const follow = vi.spyOn(usersApi, 'follow').mockResolvedValue({} as Awaited<ReturnType<typeof usersApi.follow>>)
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    await followBack('bruno')

    expect(follow).toHaveBeenCalledWith('bruno')
    expect(followerNotices.value.map((item) => [item.follower.id, item.followedBack])).toEqual([
      ['bruno', true],
      ['carla', false],
    ])
  })

  it('trata como seguido quando a API avisa que a pessoa já era seguida', async () => {
    answerWith(RECENT)
    vi.spyOn(usersApi, 'follow').mockRejectedValue({ isAxiosError: true, response: { status: 409 } })
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    await followBack('bruno')

    expect(followerNotices.value[0]?.followedBack).toBe(true)
  })

  it('mantém o aviso como está quando seguir de volta falha', async () => {
    answerWith(RECENT)
    vi.spyOn(usersApi, 'follow').mockRejectedValue({ isAxiosError: true, response: { status: 500 } })
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    await expect(followBack('bruno')).rejects.toBeTruthy()

    expect(followerNotices.value[0]?.followedBack).toBe(false)
  })

  it('limpa os avisos e para de buscar ao sair da área logada', async () => {
    const request = answerWith(RECENT)
    stop = watchFollowerNotices()
    await vi.advanceTimersByTimeAsync(0)

    stop()
    await vi.advanceTimersByTimeAsync(120_000)

    expect(followerNotices.value).toEqual([])
    expect(unseenFollowers.value).toBe(0)
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('ignora uma resposta que chega depois de sair da área logada', async () => {
    let answer: (value: Awaited<ReturnType<typeof usersApi.recentFollowers>>) => void = () => undefined
    vi.spyOn(usersApi, 'recentFollowers').mockReturnValue(new Promise((resolve) => (answer = resolve)))
    stop = watchFollowerNotices()

    stop()
    answer({ data: RECENT } as Awaited<ReturnType<typeof usersApi.recentFollowers>>)
    await vi.advanceTimersByTimeAsync(0)

    expect(followerNotices.value).toEqual([])
  })
})
