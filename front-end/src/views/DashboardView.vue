<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { firstName, monthlyGoal } from '@/store/userStore'
import { usersApi, type UserStats } from '@/services/users'
import { reviewsApi, type Review } from '@/services/reviews'
import { useAiStatus } from '@/services/ai'
import { getApiErrorMessage } from '@/services/api'
import { computeProgress } from '@/services/shelf'
import { readingApi, type OpenLibraryBook } from '@/services/reading'
import { useRecommendations } from '@/composables/useRecommendations'
import AppIcon, { type IconName } from '@/components/ui/AppIcon.vue'
import BookCover from '@/components/ui/BookCover.vue'
import ProgressBar from '@/components/ui/ProgressBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StarRating from '@/components/ui/StarRating.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import MascotImage from '@/components/ui/MascotImage.vue'
import AiBadge from '@/components/ui/AiBadge.vue'
import mascotHappy from '@/assets/images/mascote-1.png'
import mascotReading from '@/assets/images/mascote-3.png'

const { status: aiStatus, ready: aiReady } = useAiStatus()

const stats = ref<UserStats | null>(null)
const loadingStats = ref(true)
const statsError = ref('')

const communityReviews = ref<Review[]>([])
const loadingCommunity = ref(true)

const openLibrary = ref<OpenLibraryBook[]>([])
const loadingOpenLibrary = ref(true)

const { items: recommendations, loading: loadingRecommendations, message: recommendationsMessage, load: fetchRecommendations } = useRecommendations()

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
})

const formattedDate = computed(() => {
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }
  const dateStr = new Date().toLocaleDateString('pt-BR', options)
  return dateStr.charAt(0).toUpperCase() + dateStr.slice(1)
})

const currentlyReading = computed(() => stats.value?.currentlyReading ?? null)
const readingProgress = computed(() =>
  currentlyReading.value ? computeProgress(currentlyReading.value.pagesRead, currentlyReading.value.pageCount) : 0,
)

const goal = computed(() => stats.value?.monthlyGoal ?? monthlyGoal.value)
const readThisMonth = computed(() => stats.value?.readThisMonth ?? 0)
const goalPercent = computed(() => (goal.value > 0 ? Math.min(100, Math.round((readThisMonth.value / goal.value) * 100)) : 0))

const summary = computed(() => [
  { label: 'Livros lidos', value: stats.value?.booksRead ?? 0, icon: 'book-open' as IconName },
  { label: 'Páginas lidas', value: stats.value?.pagesRead ?? 0, icon: 'document' as IconName },
  { label: 'Resenhas', value: stats.value?.reviewsCount ?? 0, icon: 'pencil' as IconName },
])

const shortcuts: { name: string; path: string; icon: IconName; description: string }[] = [
  { name: 'Explorar', path: '/explorar', icon: 'search', description: 'Encontre o próximo livro' },
  { name: 'Estante', path: '/estante', icon: 'book-open', description: 'Tudo o que você guarda' },
  { name: 'Readex AI', path: '/ai', icon: 'sparkles', description: 'Perfil e recomendações' },
  { name: 'Progresso', path: '/progresso', icon: 'chart-bar', description: 'Metas e estatísticas' },
]

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })

const fetchStats = async () => {
  loadingStats.value = true
  statsError.value = ''
  try {
    const res = await usersApi.stats()
    stats.value = res.data
  } catch (error) {
    statsError.value = getApiErrorMessage(error, 'Não foi possível carregar seu resumo.')
  } finally {
    loadingStats.value = false
  }
}

const fetchCommunity = async () => {
  loadingCommunity.value = true
  try {
    const res = await reviewsApi.list({ following: true, limit: 3 })
    communityReviews.value = res.data
  } catch {
    communityReviews.value = []
  } finally {
    loadingCommunity.value = false
  }
}

const fetchOpenLibrary = async () => {
  loadingOpenLibrary.value = true
  try {
    const res = await readingApi.library({ language: 'pt', page: 1 })
    openLibrary.value = res.data.items.slice(0, 6)
  } catch {
    openLibrary.value = []
  } finally {
    loadingOpenLibrary.value = false
  }
}

onMounted(async () => {
  fetchStats()
  fetchCommunity()
  fetchOpenLibrary()
  const status = await aiReady
  if (status?.enabled && status.features.includes('recommendations')) {
    fetchRecommendations()
  }
})
</script>

<template>
  <div class="space-y-8">
    <header class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <MascotImage :src="mascotHappy" size-class="h-16 w-16 md:h-20 md:w-20" greet />
        <div>
          <h1 class="text-2xl font-bold leading-tight text-fg md:text-3xl">{{ greeting }}, {{ firstName }}!</h1>
          <p class="mt-1 text-sm font-medium text-fg-muted">{{ formattedDate }}</p>
        </div>
      </div>
      <RouterLink to="/explorar" class="btn btn-primary hidden md:inline-flex">
        <AppIcon name="plus" class="h-4 w-4" />
        Adicionar livro
      </RouterLink>
    </header>

    <section v-if="statsError" class="card flex flex-wrap items-center justify-between gap-3 p-4">
      <p role="alert" class="text-sm font-medium text-danger">{{ statsError }}</p>
      <button type="button" class="btn btn-secondary btn-sm" @click="fetchStats">Tentar novamente</button>
    </section>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div class="space-y-6 lg:col-span-2">
        <section class="card p-5 md:p-6" aria-labelledby="reading-now-title">
          <div class="mb-4 flex items-center justify-between">
            <h2 id="reading-now-title" class="section-title">Lendo agora</h2>
            <RouterLink v-if="currentlyReading" :to="`/livro/${currentlyReading.bookId}`" class="text-xs font-bold text-primary hover:underline">Detalhes</RouterLink>
          </div>

          <div v-if="loadingStats" class="flex gap-5">
            <div class="skeleton h-32 w-[88px] shrink-0"></div>
            <div class="flex-1 space-y-3 py-1">
              <div class="skeleton h-5 w-2/3"></div>
              <div class="skeleton h-4 w-1/3"></div>
              <div class="skeleton mt-6 h-2 w-full"></div>
            </div>
          </div>

          <div v-else-if="currentlyReading" class="flex gap-5">
            <BookCover :src="currentlyReading.coverUrl" :title="currentlyReading.title" size-class="w-[88px] h-32" rounded="rounded-xl" eager />
            <div class="flex min-w-0 flex-1 flex-col justify-between py-0.5">
              <div class="min-w-0">
                <h3 class="truncate text-base font-bold leading-snug text-fg md:text-lg">{{ currentlyReading.title }}</h3>
                <p class="mt-0.5 truncate text-sm font-medium text-fg-muted">{{ currentlyReading.author }}</p>
              </div>
              <div class="space-y-2">
                <div class="flex items-center justify-between text-xs font-bold text-gold">
                  <span v-if="currentlyReading.pageCount">{{ currentlyReading.pagesRead }} de {{ currentlyReading.pageCount }} páginas</span>
                  <span v-else>{{ currentlyReading.pagesRead }} páginas lidas</span>
                  <span v-if="currentlyReading.pageCount" v-count-up="`${readingProgress}%`"></span>
                </div>
                <ProgressBar v-if="currentlyReading.pageCount" :value="readingProgress" size="sm" label="Progresso da leitura atual" />
                <div class="flex flex-wrap gap-2 pt-1">
                  <RouterLink :to="`/ler/${currentlyReading.bookId}`" class="btn btn-primary btn-sm">
                    <AppIcon name="play" class="h-4 w-4" />
                    Registrar leitura
                  </RouterLink>
                </div>
              </div>
            </div>
          </div>

          <EmptyState
            v-else
            title="Você ainda não iniciou nenhuma leitura."
            description="Escolha um livro, marque como “Lendo” e acompanhe o progresso por aqui."
            :image="mascotReading"
            compact
          >
            <RouterLink to="/explorar" class="btn btn-primary btn-sm">Explorar livros</RouterLink>
          </EmptyState>
        </section>

        <section class="grid grid-cols-3 gap-3" aria-label="Resumo das leituras">
          <div v-for="(item, index) in summary" :key="item.label" v-reveal="index" class="card flex flex-col gap-2 p-4">
            <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <AppIcon :name="item.icon" class="h-4 w-4" />
            </span>
            <span v-if="loadingStats" class="skeleton h-7 w-12"></span>
            <span v-else class="text-2xl font-bold leading-none text-fg" v-count-up="item.value"></span>
            <span class="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">{{ item.label }}</span>
          </div>
        </section>

        <section class="space-y-3" aria-labelledby="shortcuts-title">
          <h2 id="shortcuts-title" class="section-title">Atalhos</h2>
          <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
            <RouterLink
              v-for="(item, index) in shortcuts"
              :key="item.path"
              v-reveal="index"
              :to="item.path"
              class="lift card flex min-h-[44px] flex-col gap-2 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-accent">
                <AppIcon :name="item.icon" class="h-5 w-5" />
              </span>
              <span class="text-sm font-bold text-fg">{{ item.name }}</span>
              <span class="text-xs text-fg-muted">{{ item.description }}</span>
            </RouterLink>
          </div>
        </section>

        <section v-if="loadingOpenLibrary || openLibrary.length" class="space-y-3" aria-labelledby="open-library-title">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h2 id="open-library-title" class="section-title">Para ler agora no Readex</h2>
              <p class="mt-1 text-xs font-medium text-fg-muted">Clássicos em domínio público com texto completo, grátis.</p>
            </div>
            <RouterLink to="/explorar" class="shrink-0 text-xs font-bold text-primary hover:underline">Ver todos</RouterLink>
          </div>
          <div v-if="loadingOpenLibrary" class="grid grid-cols-3 gap-3 sm:grid-cols-6" aria-busy="true">
            <div v-for="n in 6" :key="n" class="skeleton aspect-[2/3] w-full"></div>
          </div>
          <div v-else class="grid grid-cols-3 gap-3 sm:grid-cols-6">
            <RouterLink
              v-for="(item, index) in openLibrary"
              :key="item.id"
              v-reveal="index"
              :to="`/livro/${item.id}`"
              class="group flex min-w-0 flex-col rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookCover :src="item.coverUrl" :title="item.title" size-class="w-full aspect-[2/3] h-auto" rounded="rounded-xl" />
              <span class="mt-2 line-clamp-2 text-[11px] font-bold leading-snug text-fg transition group-hover:text-primary">{{ item.title }}</span>
              <span class="truncate text-[10px] font-semibold text-fg-muted">{{ item.author }}</span>
            </RouterLink>
          </div>
        </section>

        <section class="space-y-3" aria-labelledby="community-title">
          <div class="flex items-center justify-between">
            <h2 id="community-title" class="section-title">Da comunidade</h2>
            <RouterLink to="/comunidade" class="text-xs font-bold text-primary hover:underline">Ver feed</RouterLink>
          </div>

          <div v-if="loadingCommunity" class="space-y-3">
            <div v-for="n in 2" :key="n" class="card space-y-3 p-4">
              <div class="flex items-center gap-3">
                <div class="skeleton h-9 w-9 rounded-full"></div>
                <div class="skeleton h-4 w-32"></div>
              </div>
              <div class="skeleton h-4 w-full"></div>
              <div class="skeleton h-4 w-2/3"></div>
            </div>
          </div>

          <div v-else-if="communityReviews.length" class="space-y-3">
            <article v-for="(review, index) in communityReviews" :key="review.id" v-reveal="index" class="card space-y-3 p-4">
              <div class="flex items-center gap-3">
                <UserAvatar :src="review.user?.avatarUrl" :name="review.user?.name || 'Leitor'" size-class="h-9 w-9" />
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-bold text-fg">{{ review.user?.name || 'Leitor' }}</p>
                  <p class="text-[11px] font-semibold text-fg-muted">{{ formatDate(review.createdAt) }}</p>
                </div>
                <StarRating :model-value="review.rating" readonly size="xs" />
              </div>
              <p v-if="review.comment" class="line-clamp-3 text-sm leading-relaxed text-fg-muted">{{ review.comment }}</p>
              <RouterLink v-if="review.book" :to="`/livro/${review.book.id}`" class="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                {{ review.book.title }}
                <AppIcon name="chevron-right" class="h-3.5 w-3.5" />
              </RouterLink>
            </article>
          </div>

          <EmptyState
            v-else
            title="Nenhuma atividade de quem você segue."
            description="Siga outros leitores na Comunidade para ver as resenhas deles por aqui."
            compact
          >
            <RouterLink to="/comunidade" class="btn btn-secondary btn-sm">Encontrar leitores</RouterLink>
          </EmptyState>
        </section>
      </div>

      <div class="space-y-6">
        <section class="card p-5" aria-labelledby="goal-title">
          <div class="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 id="goal-title" class="section-title">Meta do mês</h2>
              <p class="mt-2 text-2xl font-bold text-fg">
                <span v-count-up="readThisMonth"></span>
                <span class="text-base font-semibold text-fg-muted"> de {{ goal }}</span>
              </p>
              <p class="text-xs font-semibold text-fg-muted">livros lidos este mês</p>
            </div>
            <span class="text-sm font-bold text-gold" v-count-up="`${goalPercent}%`"></span>
          </div>
          <ProgressBar :value="goalPercent" label="Progresso da meta mensal" />
          <RouterLink to="/configuracoes#leitura" class="mt-3 inline-block text-xs font-bold text-primary hover:underline">Ajustar meta</RouterLink>
        </section>

        <section v-if="aiStatus?.enabled && aiStatus.features.includes('recommendations')" class="card p-5" aria-labelledby="ai-recommendations-title">
          <div class="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 id="ai-recommendations-title" class="section-title">Recomendado para você</h2>
              <p class="mt-1 text-xs font-medium text-fg-muted">Com base na sua estante e resenhas.</p>
            </div>
            <button
              v-if="recommendations.length > 0 && !loadingRecommendations"
              type="button"
              class="icon-btn h-9 w-9"
              aria-label="Gerar novas recomendações"
              title="Gerar novas recomendações"
              @click="fetchRecommendations(true)"
            >
              <AppIcon name="refresh" class="h-4 w-4" />
            </button>
          </div>

          <div v-if="loadingRecommendations" class="space-y-3" role="status" aria-label="Gerando recomendações">
            <div v-for="n in 3" :key="n" class="flex gap-3">
              <div class="skeleton h-20 w-14 shrink-0"></div>
              <div class="flex-1 space-y-2 py-1">
                <div class="skeleton h-4 w-3/4"></div>
                <div class="skeleton h-3 w-1/2"></div>
                <div class="skeleton h-3 w-full"></div>
              </div>
            </div>
            <p class="flex items-center gap-1 text-[11px] font-semibold text-fg-muted">
              <span class="thinking-dot inline-block h-1.5 w-1.5 rounded-full bg-primary"></span>
              <span class="thinking-dot inline-block h-1.5 w-1.5 rounded-full bg-primary"></span>
              <span class="thinking-dot inline-block h-1.5 w-1.5 rounded-full bg-primary"></span>
              <span class="ml-1">Pensando em leituras para você</span>
            </p>
          </div>

          <template v-else>
            <ul v-if="recommendations.length" class="divide-y divide-border">
              <li v-for="(item, index) in recommendations" :key="item.title + item.author" v-reveal="index">
                <RouterLink
                  v-if="item.volumeId"
                  :to="`/livro/${item.volumeId}`"
                  class="group -mx-2 flex gap-3 rounded-xl p-2 transition hover:bg-surface-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <BookCover :src="item.coverUrl" :title="item.title" size-class="w-14 h-20" />
                  <div class="min-w-0 flex-1">
                    <h3 class="truncate text-sm font-bold text-fg transition group-hover:text-primary">{{ item.title }}</h3>
                    <p class="truncate text-xs font-semibold text-fg-muted">{{ item.author }}</p>
                    <p class="mt-1.5 line-clamp-3 text-xs leading-relaxed text-fg-muted">{{ item.reason }}</p>
                  </div>
                </RouterLink>
              </li>
            </ul>
            <p v-if="recommendationsMessage" class="py-2 text-center text-xs font-medium leading-relaxed text-fg-muted">{{ recommendationsMessage }}</p>
            <div class="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
              <AiBadge />
              <RouterLink to="/ai" class="text-xs font-bold text-primary hover:underline">Abrir Readex AI</RouterLink>
            </div>
          </template>
        </section>
      </div>
    </div>
  </div>
</template>
