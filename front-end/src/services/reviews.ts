import { api } from './api'

export interface Review {
  id: string
  rating: number
  comment: string | null
  createdAt: string
  updatedAt?: string
  userId: string
  bookId: string
  user?: { id: string; name: string; avatarUrl?: string | null }
  book?: { id: string; title: string; author: string; coverUrl?: string | null }
  likes?: { userId: string }[]
}

export interface ReviewListParams {
  bookId?: string
  userId?: string
  following?: boolean
  limit?: number
}

export const reviewsApi = {
  list: (params: ReviewListParams = {}) =>
    api.get<Review[]>('/reviews', {
      params: {
        ...(params.bookId ? { bookId: params.bookId } : {}),
        ...(params.userId ? { userId: params.userId } : {}),
        ...(params.following ? { following: '1' } : {}),
        ...(params.limit ? { limit: params.limit } : {}),
      },
    }),
  create: (payload: { bookId: string; rating: number; comment: string | null }) => api.post<Review>('/reviews', payload),
  update: (id: string, payload: { rating: number; comment: string | null }) =>
    api.put<Review>(`/reviews/${encodeURIComponent(id)}`, payload),
  remove: (id: string) => api.delete(`/reviews/${encodeURIComponent(id)}`),
  toggleLike: (id: string) => api.post<{ liked: boolean }>(`/reviews/${encodeURIComponent(id)}/like`),
}
