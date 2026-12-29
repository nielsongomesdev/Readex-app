import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'

import ComunidadeView from './ComunidadeView.vue'
import { reviewsApi, type Review } from '@/services/reviews'
import { usersApi, type FollowEdge, type PublicUser } from '@/services/users'
import { apiResponse, deferred, viewMountOptions } from '@/testing/viewTestKit'

type ReviewsResponse = ReturnType<typeof apiResponse<Review[]>>

const review = (id: string, comment: string): Review => ({
  id,
  rating: 4,
  comment,
  createdAt: '2026-12-01T00:00:00.000Z',
  userId: 'outro',
  bookId: 'livro',
})

const tab = (wrapper: ReturnType<typeof shallowMount>, name: string) =>
  wrapper.findAll('[role="tab"]').find((button) => button.text() === name)

describe('ComunidadeView', () => {
  beforeEach(() => {
    vi.spyOn(usersApi, 'list').mockResolvedValue(apiResponse<PublicUser[]>([]))
    vi.spyOn(usersApi, 'following').mockResolvedValue(apiResponse<FollowEdge[]>([]))
  })

  afterEach(() => vi.restoreAllMocks())

  it('mostra o feed da aba ativa mesmo quando as respostas chegam fora de ordem', async () => {
    const followingFeed = deferred<ReviewsResponse>()
    const everyoneFeed = deferred<ReviewsResponse>()
    vi.spyOn(reviewsApi, 'list')
      .mockResolvedValueOnce(apiResponse<Review[]>([]))
      .mockReturnValueOnce(followingFeed.promise)
      .mockReturnValueOnce(everyoneFeed.promise)
    const wrapper = shallowMount(ComunidadeView, viewMountOptions)
    await flushPromises()

    await tab(wrapper, 'Seguindo')?.trigger('click')
    await tab(wrapper, 'Todos')?.trigger('click')
    everyoneFeed.resolve(apiResponse([review('r-todos', 'Resenha de todos')]))
    await flushPromises()
    followingFeed.resolve(apiResponse([review('r-seguindo', 'Resenha de quem sigo')]))
    await flushPromises()

    expect(tab(wrapper, 'Todos')?.attributes('aria-selected')).toBe('true')
    expect(wrapper.text()).toContain('Resenha de todos')
    expect(wrapper.text()).not.toContain('Resenha de quem sigo')
  })
})
