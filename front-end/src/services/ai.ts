import { ref } from 'vue'
import { api } from './api'

const AI_TIMEOUT_MS = 45000

export type AiFeature = 'insights' | 'recommendations' | 'profile' | 'assistant' | 'reviewAssist' | 'translation'

export interface AiStatus {
  enabled: boolean
  provider: string | null
  model: string | null
  features: AiFeature[]
}

export interface BookInsight {
  summary: string
  themes: string[]
  idealFor: string
  discussionQuestions: string[]
  readingTip: string
  cached: boolean
  generatedAt: string
}

export interface SuggestedBook {
  title: string
  author: string
  reason: string
  volumeId: string | null
  coverUrl: string | null
}

export interface Recommendations {
  items: SuggestedBook[]
  cached: boolean
  generatedAt: string
}

export interface ProfileStats {
  booksRead: number
  booksReading: number
  wantToRead: number
  reviewsCount: number
  averageRating: number | null
  pagesRead: number
  topCategories: { name: string; count: number }[]
  topAuthors: { name: string; count: number }[]
}

export interface ReadingProfileContent {
  headline: string
  summary: string
  traits: string[]
  strengths: string[]
  diversify: { suggestion: string; why: string }[]
  nextStep: string
}

export interface ReadingProfile {
  status: 'ready' | 'insufficient'
  stats: ProfileStats
  profile: ReadingProfileContent | null
  cached: boolean
  generatedAt: string | null
  minimum: { books: number }
}

export interface AssistantMessageMeta {
  suggestedBooks?: SuggestedBook[]
  followUps?: string[]
}

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  meta: AssistantMessageMeta | null
  createdAt: string
}

export interface AssistantConversation {
  id: string | null
  messages: AssistantMessage[]
}

export interface AssistantReply {
  conversationId: string
  userMessage: AssistantMessage
  assistantMessage: AssistantMessage
}

export type ReviewAssistResult =
  | { mode: 'questions'; questions: string[] }
  | { mode: 'polish'; polished: string; changes: string[] }

const status = ref<AiStatus | null>(null)
const statusFailed = ref(false)
let statusPromise: Promise<AiStatus | null> | null = null

function requestAiStatus(): Promise<AiStatus | null> {
  statusFailed.value = false
  return api
    .get<AiStatus>('/ai/status')
    .then((res) => {
      const data: AiStatus = { ...res.data, features: Array.isArray(res.data.features) ? res.data.features : [] }
      status.value = data
      return data
    })
    .catch(() => {
      statusPromise = null
      statusFailed.value = true
      return null
    })
}

export function useAiStatus() {
  statusPromise ??= requestAiStatus()
  return { status, failed: statusFailed, ready: statusPromise }
}

export function hasAiFeature(feature: AiFeature): boolean {
  return Boolean(status.value?.enabled && status.value.features.includes(feature))
}

const aiRequest = { timeout: AI_TIMEOUT_MS }

export const aiApi = {
  getBookInsight: (bookId: string, refresh = false) =>
    api.get<BookInsight>(`/ai/books/${encodeURIComponent(bookId)}/insights`, {
      ...aiRequest,
      params: refresh ? { refresh: '1' } : {},
    }),
  getRecommendations: (refresh = false) =>
    api.get<Recommendations>('/ai/recommendations', { ...aiRequest, params: refresh ? { refresh: '1' } : {} }),
  getProfile: (refresh = false) =>
    api.get<ReadingProfile>('/ai/profile', { ...aiRequest, params: refresh ? { refresh: '1' } : {} }),
  getConversation: () => api.get<AssistantConversation>('/ai/assistant/conversation'),
  sendMessage: (message: string) => api.post<AssistantReply>('/ai/assistant/messages', { message }, aiRequest),
  clearConversation: () => api.delete('/ai/assistant/conversation'),
  reviewAssist: (payload: { bookId: string; draft: string; rating: number; mode: 'questions' | 'polish' }) =>
    api.post<ReviewAssistResult>('/ai/reviews/assist', payload, aiRequest),
  translate: (texts: string[]) => api.post<{ translations: string[] }>('/ai/translations', { texts }, aiRequest),
}
