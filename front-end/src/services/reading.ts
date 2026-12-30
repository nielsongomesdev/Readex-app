import { api } from './api'

export type ReadingKind = 'full' | 'sample' | 'none'

export interface ReadingAvailability {
  kind: ReadingKind
  full?: { provider: 'gutenberg'; externalId: string; pageCount: number; title: string }
  sample?: { googleVolumeId: string | null; identifiers: string[]; webUrl: string }
  external: { openLibraryUrl?: string; gutenbergUrl?: string; googleBooksUrl?: string }
}

export interface ReadingText {
  bookId: string
  title: string
  pageCount: number
  pages: string[]
}

export interface OpenLibraryBook {
  id: string
  title: string
  author: string
  coverUrl: string | null
  downloads: number
  categories: string[]
}

export interface FamousClassic extends OpenLibraryBook {
  language: string
}

export interface OpenLibraryPage {
  items: OpenLibraryBook[]
  page: number
  hasMore: boolean
  language: string
}

export type LibraryLanguage = 'pt' | 'en'

export const LIBRARY_LANGUAGES: { id: LibraryLanguage; label: string; description: string }[] = [
  { id: 'pt', label: 'Português', description: 'Clássicos em domínio público com texto completo e gratuito, em português.' },
  {
    id: 'en',
    label: 'Inglês',
    description: 'Clássicos em domínio público com texto completo e gratuito, em inglês. Em navegadores compatíveis, o leitor traduz a página para português.',
  },
]

export const READING_LABELS: Record<ReadingKind, { badge: string; action: string; description: string }> = {
  full: {
    badge: 'Leitura completa no Readex',
    action: 'Ler no Readex',
    description: 'Obra em domínio público: o texto integral está disponível aqui, grátis e com progresso automático.',
  },
  sample: {
    badge: 'Amostra oficial disponível',
    action: 'Ler amostra',
    description: 'A editora liberou uma prévia no Google Books. O restante você lê no seu livro e registra o progresso aqui.',
  },
  none: {
    badge: 'Registre sua leitura',
    action: 'Registrar leitura',
    description: 'Este livro não tem texto disponível no Readex. Leia no seu exemplar e acompanhe o progresso por aqui.',
  },
}

export function isPublicDomainId(bookId: string): boolean {
  return /^PG\d+$/.test(bookId)
}

export function knownAvailability(bookId: string): ReadingAvailability | null {
  return isPublicDomainId(bookId) ? { kind: 'full', external: {} } : null
}

export const readingApi = {
  availability: (bookId: string) => api.get<ReadingAvailability>(`/reading/${encodeURIComponent(bookId)}`, { timeout: 45000 }),
  text: (bookId: string) => api.get<ReadingText>(`/reading/${encodeURIComponent(bookId)}/text`, { timeout: 45000 }),
  famous: () => api.get<{ items: FamousClassic[] }>('/reading/library/famous'),
  library: (params: { language?: LibraryLanguage; page?: number; topic?: string } = {}) =>
    api.get<OpenLibraryPage>('/reading/library', {
      params: {
        language: params.language ?? 'pt',
        page: params.page ?? 1,
        ...(params.topic ? { topic: params.topic } : {}),
      },
    }),
}
