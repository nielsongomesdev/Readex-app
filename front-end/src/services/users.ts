import { api } from './api'

export interface PublicUser {
  id: string
  name: string
  handle: string | null
  bio: string | null
  avatarUrl: string | null
  createdAt: string
}

export interface PublicUserDetails extends PublicUser {
  followersCount: number
  followingCount: number
  reviewsCount: number
}

export interface FollowEdge {
  followerId: string
  followingId: string
  createdAt: string
  follower?: PublicUser
  following?: PublicUser
}

export interface FollowerNotice {
  follower: PublicUser
  followedAt: string
  unseen: boolean
  followedBack: boolean
}

export interface RecentFollowers {
  unseenCount: number
  followers: FollowerNotice[]
}

export interface MonthCount {
  month: string
  label: string
  count: number
}

export interface UserStats {
  booksRead: number
  booksReading: number
  wantToRead: number
  pagesRead: number
  reviewsCount: number
  readThisMonth: number
  monthlyGoal: number
  readByMonth: MonthCount[]
  currentlyReading: {
    bookId: string
    title: string
    author: string
    coverUrl: string | null
    pagesRead: number
    pageCount: number | null
  } | null
}

export const usersApi = {
  list: () => api.get<PublicUser[]>('/users'),
  get: (id: string) => api.get<PublicUserDetails>(`/users/${encodeURIComponent(id)}`),
  stats: () => api.get<UserStats>('/users/me/stats'),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    api.patch<{ token?: string } | undefined>('/users/me/password', payload),
  follow: (id: string) => api.post(`/users/${encodeURIComponent(id)}/follow`),
  unfollow: (id: string) => api.delete(`/users/${encodeURIComponent(id)}/unfollow`),
  followers: () => api.get<FollowEdge[]>('/followers'),
  following: () => api.get<FollowEdge[]>('/following'),
  followersOf: (id: string) => api.get<FollowEdge[]>(`/users/${encodeURIComponent(id)}/followers`),
  followingOf: (id: string) => api.get<FollowEdge[]>(`/users/${encodeURIComponent(id)}/following`),
  recentFollowers: () => api.get<RecentFollowers>('/followers/recent'),
  markFollowersSeen: (until: string) => api.post('/followers/seen', { until }),
}
