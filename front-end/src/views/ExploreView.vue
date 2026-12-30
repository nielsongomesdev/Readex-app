<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiErrorMessage } from '@/services/api'
import { booksApi, catalogApi, recordToSummary, volumeToSummary, type BookSummary } from '@/services/books'
import { LIBRARY_LANGUAGES, readingApi, type LibraryLanguage, type OpenLibraryBook } from '@/services/reading'
import PageHeader from '@/components/ui/PageHeader.vue'
import BookCover from '@/components/ui/BookCover.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StarRating from '@/components/ui/StarRating.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FamousClassics from '@/components/reading/FamousClassics.vue'
import { RECENT_SEARCHES_KEY } from '@/lib/recentSearches'
import mascotSearch from '@/assets/images/mascote-4.png'

const route = useRoute()
const router = useRouter()

const RECENT_LIMIT = 6
const SEARCH_DEBOUNCE_MS = 400

const searchQuery = ref(typeof route.query.q === 'string' ? route.query.q : '')
const results = ref<BookSummary[]>([])
const totalItems = ref(0)
const loading = ref(false)
const errorMessage = ref('')
const hasSearched = ref(false)
const selectedCategory = ref('')

const highlights = ref<BookSummary[]>([])
const loadingHighlights = ref(true)

const categories: { label: string; query: string }[] = [
  { label: 'Ficção científica', query: 'subject:"science fiction"' },
  { label: 'Fantasia', query: 'subject:fantasy' },
  { label: 'Romance', query: 'subject:romance' },
  { label: 'Não ficção', query: 'subject:nonfiction' },
  { label: 'Terror', query: 'subject:horror' },
  { label: 'Clássicos', query: 'subject:classics' },
  { label: 'Biografia', query: 'subject:biography' },
  { label: 'Negócios', query: 'subject:business' },
]

const loadRecentSearches = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]')
    return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string').slice(0, RECENT_LIMIT) : []
  } catch {
    return []
  }
}

const recentSearches = ref<string[]>(loadRecentSearches())

const saveRecentSearches = () => {
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches.value))
  } catch {
    return
  }
}

const rememberSearch = (term: string) => {
  recentSearches.value = [term, ...recentSearches.value.filter((item) => item !== term)].slice(0, RECENT_LIMIT)
  saveRecentSearches()
}

const removeSearch = (term: string) => {
  recentSearches.value = recentSearches.value.filter((item) => item !== term)
  saveRecentSearches()
}

let requestId = 0

const resetSearch = () => {
  requestId++
  loading.value = false
  results.value = []
  hasSearched.value = false
  errorMessage.value = ''
  selectedCategory.value = ''
}

const runSearch = async (term: string, label = '') => {
  const query = term.trim()
  if (!query) {
    resetSearch()
    return
  }

  const currentRequest = ++requestId
  loading.value = true
  hasSearched.value = true
  errorMessage.value = ''

  try {
    const res = await catalogApi.search(query, 24)
    if (currentRequest !== requestId) return
    results.value = (res.data.items || []).map(volumeToSummary)
    totalItems.value = res.data.totalItems || results.value.length
    if (!label) rememberSearch(query)
  } catch (error) {
    if (currentRequest !== requestId) return
    results.value = []
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível buscar livros agora. Tente novamente em instantes.')
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

let debounce: number | undefined
watch(searchQuery, (value) => {
  window.clearTimeout(debounce)
  const clearedBySelectingCategory = !value && Boolean(selectedCategory.value)
  if (clearedBySelectingCategory) return
  selectedCategory.value = ''
  debounce = window.setTimeout(() => {
    runSearch(value)
    router.replace({ query: value.trim() ? { q: value.trim() } : {} })
  }, SEARCH_DEBOUNCE_MS)
})

const submitSearch = () => {
  window.clearTimeout(debounce)
  runSearch(searchQuery.value)
}

const clearSearch = () => {
  searchQuery.value = ''
  resetSearch()
}

const selectRecent = (term: string) => {
  searchQuery.value = term
}

const selectCategory = (category: { label: string; query: string }) => {
  window.clearTimeout(debounce)
  searchQuery.value = ''
  selectedCategory.value = category.label
  router.replace({ query: {} })
  runSearch(category.query, category.label)
}

const resultsTitle = computed(() => {
  if (selectedCategory.value) return `Livros de ${selectedCategory.value}`
  if (hasSearched.value) return `Resultados para “${searchQuery.value.trim()}”`
  return 'Livros no Readex'
})

const fetchHighlights = async () => {
  loadingHighlights.value = true
  try {
    const res = await booksApi.list()
    highlights.value = (res.data || []).slice(0, 12).map(recordToSummary)
  } catch {
    highlights.value = []
  } finally {
    loadingHighlights.value = false
  }
}

const visibleBooks = computed(() => (hasSearched.value ? results.value : highlights.value))
const showSkeleton = computed(() => loading.value || (!hasSearched.value && loadingHighlights.value))

const openLibrary = ref<OpenLibraryBook[]>([])
const openLibraryPage = ref(1)
const openLibraryHasMore = ref(false)
const loadingOpenLibrary = ref(true)
const openLibraryError = ref('')

const libraryLanguage = ref<LibraryLanguage>('pt')
const libraryDescription = computed(() => LIBRARY_LANGUAGES.find((language) => language.id === libraryLanguage.value)?.description ?? '')

const fetchOpenLibrary = async (page = 1) => {
  const language = libraryLanguage.value
  loadingOpenLibrary.value = true
  openLibraryError.value = ''
  try {
    const res = await readingApi.library({ language, page })
    if (language !== libraryLanguage.value) return
    openLibrary.value = page === 1 ? res.data.items : [...openLibrary.value, ...res.data.items]
    openLibraryPage.value = res.data.page
    openLibraryHasMore.value = res.data.hasMore
  } catch (error) {
    if (language === libraryLanguage.value) openLibraryError.value = getApiErrorMessage(error, 'A biblioteca aberta não carregou agora.')
  } finally {
    if (language === libraryLanguage.value) loadingOpenLibrary.value = false
  }
}

const chooseLibraryLanguage = (language: LibraryLanguage) => {
  if (language === libraryLanguage.value) return
  libraryLanguage.value = language
  openLibrary.value = []
  openLibraryHasMore.value = false
  fetchOpenLibrary()
}

const retryOpenLibrary = () => fetchOpenLibrary(openLibrary.value.length ? openLibraryPage.value + 1 : 1)

onMounted(() => {
  fetchHighlights()
  fetchOpenLibrary()
  if (searchQuery.value.trim()) runSearch(searchQuery.value)
})

onBeforeUnmount(() => {
  window.clearTimeout(debounce)
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Explorar" subtitle="Descubra autores, gêneros e histórias para a próxima leitura." compact />

    <form class="relative" role="search" @submit.prevent="submitSearch">
      <label for="explore-search" class="sr-only">Buscar livros, autores ou ISBN</label>
      <AppIcon name="search" class="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
      <input
        id="explore-search"
        v-model="searchQuery"
        type="search"
        autocomplete="off"
        placeholder="Buscar por título, autor ou ISBN"
        class="input rounded-2xl py-4 pl-12 pr-12 text-sm shadow-card"
      />
      <button
        v-if="searchQuery"
        type="button"
        class="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-fg-muted transition hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Limpar busca"
        @click="clearSearch"
      >
        <AppIcon name="close" class="h-4 w-4" />
      </button>
    </form>

    <div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div class="space-y-8 lg:col-span-2">
      <FamousClassics v-if="!hasSearched" />

      <section v-if="!hasSearched" class="space-y-4" aria-labelledby="open-library-title">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 id="open-library-title" class="text-base font-bold text-fg">Para ler agora no Readex</h2>
            <p class="text-xs font-medium text-fg-muted">{{ libraryDescription }}</p>
          </div>
          <span class="shrink-0 rounded-full bg-accent px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-fg">Leitura completa</span>
        </div>

        <div class="inline-flex rounded-xl border border-border bg-surface-2 p-1" role="radiogroup" aria-label="Idioma dos clássicos">
          <button
            v-for="language in LIBRARY_LANGUAGES"
            :key="language.id"
            type="button"
            role="radio"
            :aria-checked="libraryLanguage === language.id"
            class="min-h-[44px] rounded-lg px-4 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[36px]"
            :class="libraryLanguage === language.id ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'"
            @click="chooseLibraryLanguage(language.id)"
          >
            {{ language.label }}
          </button>
        </div>

        <div v-if="loadingOpenLibrary && openLibrary.length === 0" class="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6" aria-busy="true">
          <div v-for="n in 6" :key="n" class="space-y-2"><div class="skeleton aspect-[2/3] w-full"></div><div class="skeleton h-3 w-3/4"></div></div>
        </div>

        <template v-else>
          <div v-if="openLibrary.length" class="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            <RouterLink
              v-for="(item, index) in openLibrary"
              :key="item.id"
              v-reveal="Math.min(index, 8)"
              :to="`/livro/${item.id}`"
              class="group flex min-w-0 flex-col rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookCover :src="item.coverUrl" :title="item.title" size-class="w-full aspect-[2/3] h-auto" rounded="rounded-xl" />
              <span class="mt-2 line-clamp-2 text-xs font-bold leading-snug text-fg transition group-hover:text-primary">{{ item.title }}</span>
              <span class="truncate text-[11px] font-semibold text-fg-muted">{{ item.author }}</span>
            </RouterLink>
          </div>
          <div v-if="openLibraryError" class="flex flex-wrap items-center gap-3">
            <p role="alert" class="text-xs font-semibold text-danger">{{ openLibraryError }}</p>
            <button type="button" :disabled="loadingOpenLibrary" class="btn btn-secondary btn-sm" @click="retryOpenLibrary">Tentar novamente</button>
          </div>
          <div v-else-if="openLibraryHasMore" class="flex justify-center">
            <button type="button" :disabled="loadingOpenLibrary" class="btn btn-secondary btn-sm" @click="fetchOpenLibrary(openLibraryPage + 1)">
              {{ loadingOpenLibrary ? 'Carregando...' : 'Ver mais clássicos' }}
            </button>
          </div>
        </template>
      </section>

      <section class="space-y-4" aria-live="polite">
        <div class="flex items-center justify-between gap-3">
          <h2 class="truncate text-base font-bold text-fg">{{ resultsTitle }}</h2>
          <span v-if="hasSearched && !loading && results.length" class="shrink-0 text-xs font-semibold text-fg-muted">{{ results.length }} {{ results.length === 1 ? 'resultado' : 'resultados' }}</span>
        </div>

        <div v-if="showSkeleton" class="space-y-3" aria-busy="true">
          <div v-for="n in 5" :key="n" class="card flex gap-4 p-4">
            <div class="skeleton h-24 w-16 shrink-0"></div>
            <div class="flex-1 space-y-2 py-1">
              <div class="skeleton h-4 w-2/3"></div>
              <div class="skeleton h-3 w-1/3"></div>
              <div class="skeleton h-3 w-1/2"></div>
            </div>
          </div>
        </div>

        <EmptyState v-else-if="errorMessage" title="A busca falhou." :description="errorMessage" :image="mascotSearch">
          <button type="button" class="btn btn-primary btn-sm" @click="submitSearch">Tentar novamente</button>
        </EmptyState>

        <EmptyState
          v-else-if="visibleBooks.length === 0"
          :title="hasSearched ? 'Nenhum livro encontrado.' : 'Nenhum livro cadastrado ainda.'"
          :description="hasSearched ? 'Confira a grafia ou tente buscar pelo autor.' : 'Faça uma busca para começar: os livros abertos no Readex aparecem aqui.'"
          :image="mascotSearch"
        />

        <div v-else class="space-y-3">
          <RouterLink
            v-for="(book, index) in visibleBooks"
            :key="book.id"
            v-reveal="Math.min(index, 8)"
            :to="`/livro/${book.id}`"
            class="lift card group flex gap-4 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BookCover :src="book.cover" :title="book.title" size-class="w-16 h-24" />
            <div class="flex min-w-0 flex-1 flex-col justify-between py-0.5">
              <div class="min-w-0">
                <h3 class="line-clamp-2 text-sm font-bold leading-snug text-fg transition group-hover:text-primary">{{ book.title }}</h3>
                <p class="mt-0.5 truncate text-xs font-semibold text-fg-muted">{{ book.author }}</p>
              </div>
              <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-fg-muted">
                <StarRating v-if="book.rating" :model-value="book.rating" readonly size="xs" show-value />
                <span v-if="book.publishedYear">{{ book.publishedYear }}</span>
                <span v-if="book.pageCount">{{ book.pageCount }} págs</span>
                <span v-if="book.categories[0]" class="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">{{ book.categories[0] }}</span>
              </div>
            </div>
            <AppIcon name="chevron-right" class="hidden self-center text-fg-subtle sm:block" />
          </RouterLink>
        </div>
      </section>
      </div>

      <aside class="space-y-8">
        <section class="space-y-3" aria-labelledby="genres-title">
          <h2 id="genres-title" class="section-title">Explorar por gênero</h2>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="category in categories"
              :key="category.label"
              type="button"
              class="chip"
              :class="selectedCategory === category.label ? 'chip-active' : ''"
              :aria-pressed="selectedCategory === category.label"
              @click="selectCategory(category)"
            >
              {{ category.label }}
            </button>
          </div>
        </section>

        <section v-if="recentSearches.length" class="space-y-3" aria-labelledby="recent-title">
          <h2 id="recent-title" class="section-title">Pesquisas recentes</h2>
          <ul class="space-y-2">
            <li v-for="term in recentSearches" :key="term" class="card flex items-center justify-between gap-2 px-3 py-2">
              <button type="button" class="flex min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="selectRecent(term)">
                <AppIcon name="clock" class="h-4 w-4 shrink-0 text-primary" />
                <span class="truncate text-xs font-semibold text-fg">{{ term }}</span>
              </button>
              <button type="button" class="rounded-md p-1 text-fg-muted transition hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-label="`Remover ${term} das pesquisas recentes`" @click="removeSearch(term)">
                <AppIcon name="close" class="h-3.5 w-3.5" />
              </button>
            </li>
          </ul>
        </section>

        <section class="card-muted space-y-2 p-4">
          <p class="text-xs font-bold text-gold">Dica</p>
          <p class="text-xs leading-relaxed text-fg-muted">
            Use <span class="font-semibold text-fg">inauthor:</span> para buscar por autor, como <span class="font-semibold text-fg">inauthor:Clarice Lispector</span>.
          </p>
        </section>
      </aside>
    </div>
  </div>
</template>
