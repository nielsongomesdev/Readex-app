import { computed, ref } from 'vue'
import { api, USER_STORAGE_KEY, clearStoredToken, getStoredToken, storeToken } from '../services/api'
import { DEFAULT_AVATAR_PRESET } from '../lib/avatars'

export interface UserProfile {
  id: string
  name: string
  email: string
  handle: string | null
  bio: string | null
  avatarUrl: string | null
  monthlyGoal: number
  favoriteGenres: string[]
  createdAt?: string
}

export interface ProfilePatch {
  name?: string
  handle?: string
  bio?: string
  avatarUrl?: string
  monthlyGoal?: number
  favoriteGenres?: string[]
}

const DEFAULT_MONTHLY_GOAL = 4

function normalizeUser(raw: Partial<UserProfile> & { id: string; name: string; email: string }): UserProfile {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    handle: raw.handle ?? null,
    bio: raw.bio ?? null,
    avatarUrl: raw.avatarUrl ?? null,
    monthlyGoal: typeof raw.monthlyGoal === 'number' && raw.monthlyGoal > 0 ? raw.monthlyGoal : DEFAULT_MONTHLY_GOAL,
    favoriteGenres: Array.isArray(raw.favoriteGenres) ? raw.favoriteGenres : [],
    ...(raw.createdAt ? { createdAt: raw.createdAt } : {}),
  }
}

function readStoredUser(): UserProfile | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(USER_STORAGE_KEY) || 'null') as (Partial<UserProfile> & { id?: string }) | null
    if (!parsed || !parsed.id || !parsed.name || !parsed.email) return null
    return normalizeUser(parsed as Partial<UserProfile> & { id: string; name: string; email: string })
  } catch {
    return null
  }
}

export const user = ref<UserProfile | null>(readStoredUser())
export const token = ref(getStoredToken())

export const userId = computed(() => user.value?.id ?? '')
export const name = computed(() => user.value?.name ?? '')
export const email = computed(() => user.value?.email ?? '')
export const bio = computed(() => user.value?.bio ?? '')
export const handle = computed(() => (user.value?.handle ? `@${user.value.handle}` : ''))
export const avatarUrl = computed(() => user.value?.avatarUrl || DEFAULT_AVATAR_PRESET)
export const monthlyGoal = computed(() => user.value?.monthlyGoal ?? DEFAULT_MONTHLY_GOAL)
export const favoriteGenres = computed(() => user.value?.favoriteGenres ?? [])
export const firstName = computed(() => {
  const value = name.value.trim()
  return value ? (value.split(' ')[0] ?? value) : 'Leitor'
})

export function isAuthenticated(): boolean {
  return Boolean(getStoredToken())
}

function persistUser(profile: UserProfile) {
  user.value = profile
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile))
}

export function setSession(newToken: string, rawUser: Partial<UserProfile> & { id: string; name: string; email: string }, remember = true) {
  token.value = newToken
  storeToken(newToken, remember)
  persistUser(normalizeUser({ ...user.value, ...rawUser }))
}

export function clearSession() {
  token.value = ''
  user.value = null
  clearStoredToken()
}

export async function loadUser() {
  if (!isAuthenticated()) return null
  try {
    const res = await api.get<UserProfile>('/users/me')
    if (res.data) persistUser(normalizeUser(res.data))
    return user.value
  } catch {
    return user.value
  }
}

export async function updateProfile(patch: ProfilePatch) {
  const res = await api.patch<UserProfile>('/users/me', patch)
  persistUser(normalizeUser(res.data))
  return user.value
}

export async function login(credentials: { email: string; password: string; remember?: boolean }) {
  const res = await api.post<{ token: string; user: UserProfile }>('/login', {
    email: credentials.email,
    password: credentials.password,
  })
  setSession(res.data.token, res.data.user, credentials.remember ?? true)
  await loadUser()
  return user.value
}

export function logout() {
  clearSession()
}

export async function deleteAccount() {
  await api.delete('/users/me')
  clearSession()
}

if (token.value) {
  loadUser()
}
