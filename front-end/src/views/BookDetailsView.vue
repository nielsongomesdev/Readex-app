<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getApiErrorMessage } from '@/services/api'
import { booksApi, catalogApi, summaryToPayload, volumeToSummary, type BookSummary } from '@/services/books'
import { shelfApi, computeProgress, finishedDate, type ShelfItem, type ShelfStatus, SHELF_STATUSES } from '@/services/shelf'
import { reviewsApi, type Review } from '@/services/reviews'
import { aiApi, useAiStatus, type BookInsight } from '@/services/ai'
import { knownAvailability, readingApi, READING_LABELS, type ReadingAvailability } from '@/services/reading'
import { userId } from '@/store/userStore'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'
import { useTextTranslation } from '@/composables/useTextTranslation'
import PageHeader from '@/components/ui/PageHeader.vue'
import ZoomableCover from '@/components/ui/ZoomableCover.vue'
import ProgressBar from '@/components/ui/ProgressBar.vue'
import StarRating from '@/components/ui/StarRating.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import AiBadge from '@/components/ui/AiBadge.vue'
import MascotImage from '@/components/ui/MascotImage.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotReading from '@/assets/images/mascote-3.png'
import mascotAlert from '@/assets/images/mascote-4.png'

const route = useRoute()
const toast = useToast()
const { confirm: confirmDialog } = useConfirm()
const { status: aiStatus } = useAiStatus()

const bookId = computed(() => String(route.params.id ?? ''))

const book = ref<BookSummary | null>(null)
const loading = ref(true)
const errorMessage = ref('')
const registered = ref(false)

const shelfItem = ref<ShelfItem | null>(null)
const pagesRead = ref(0)
const savingShelf = ref(false)

const reviews = ref<Review[]>([])
const loadingReviews = ref(true)

const insight = ref<BookInsight | null>(null)
const loadingInsight = ref(false)
const insightError = ref('')

const availability = ref<ReadingAvailability | null>(null)
const checkingAvailability = ref(false)

const synopsisExpanded = ref(false)

const readingKind = computed(() => availability.value?.kind ?? 'none')
const readingLabels = computed(() => READING_LABELS[readingKind.value])

const shelfStatus = computed<ShelfStatus | ''>(() => shelfItem.value?.status ?? '')
const pageCount = computed(() => book.value?.pageCount ?? null)
const progress = computed(() => computeProgress(pagesRead.value, pageCount.value, shelfStatus.value || undefined))
const pagesLeft = computed(() => (pageCount.value ? Math.max(0, pageCount.value - pagesRead.value) : null))

const communityAverage = computed(() => {
  if (!reviews.value.length) return null
  const sum = reviews.value.reduce((total, review) => total + review.rating, 0)
  return Math.round((sum / reviews.value.length) * 10) / 10
})

const myReview = computed(() => reviews.value.find((review) => review.userId === userId.value) ?? null)

const bookTexts = computed(() => [book.value?.description ?? '', book.value?.title ?? '', ...(book.value?.categories ?? [])])
const insightTexts = computed(() => {
  if (!insight.value) return []
  const { summary, idealFor, readingTip, themes, discussionQuestions } = insight.value
  return [summary, idealFor, readingTip, ...themes, ...discussionQuestions]
})
const reviewTexts = computed(() => reviews.value.map((review) => [review.comment ?? '']))

const translation = useTextTranslation(() => [bookTexts.value, insightTexts.value, ...reviewTexts.value])
const displayTitle = computed(() => translation.shown(book.value?.title ?? ''))
const description = computed(() => translation.shown(book.value?.description ?? ''))
const displayCategories = computed(() => (book.value?.categories ?? []).map((category) => translation.shown(category)))

const synopsisIsLong = computed(() => description.value.length > 600)
const synopsisText = computed(() => {
  if (!synopsisIsLong.value || synopsisExpanded.value) return description.value
  return `${description.value.slice(0, 600).trimEnd()}…`
})

const insightsEnabled = computed(() => Boolean(aiStatus.value?.enabled && aiStatus.value.features.includes('insights')))

const meta = computed(() => {
  if (!book.value) return []
  const items: { label: string; value: string }[] = []
  if (book.value.publishedYear) items.push({ label: 'Ano', value: String(book.value.publishedYear) })
  if (book.value.pageCount) items.push({ label: 'Páginas', value: String(book.value.pageCount) })
  if (book.value.publisher) items.push({ label: 'Editora', value: book.value.publisher })
  if (displayCategories.value[0]) items.push({ label: 'Gênero', value: displayCategories.value[0] })
  return items
})

const formatDate = (value: string) => new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

const ensureRegistered = async () => {
  if (registered.value || !book.value) return
  const res = await booksApi.register(summaryToPayload(book.value))
  registered.value = true
  const saved = res.data
  if (saved && book.value) {
    book.value = {
      ...book.value,
      cover: book.value.cover || saved.coverUrl || '',
      pageCount: book.value.pageCount ?? saved.pageCount ?? null,
    }
  }
}

const fetchBook = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const res = await catalogApi.getVolume(bookId.value)
    book.value = volumeToSummary(res.data)
  } catch (error) {
    book.value = null
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar este livro agora. Tente novamente em instantes.')
  } finally {
    loading.value = false
  }
}

const fetchShelf = async () => {
  try {
    const res = await shelfApi.list()
    const item = (res.data || []).find((entry) => entry.bookId === bookId.value) ?? null
    shelfItem.value = item
    pagesRead.value = item?.pagesRead ?? 0
    if (item && book.value && !book.value.pageCount && item.book?.pageCount) {
      book.value = { ...book.value, pageCount: item.book.pageCount }
    }
    if (item) await ensureRegistered().catch(() => undefined)
  } catch {
    shelfItem.value = null
  }
}

const fetchReviews = async () => {
  loadingReviews.value = true
  try {
    const res = await reviewsApi.list({ bookId: bookId.value, limit: 50 })
    reviews.value = res.data || []
  } catch {
    reviews.value = []
  } finally {
    loadingReviews.value = false
  }
}

const loadAvailability = async () => {
  const known = knownAvailability(bookId.value)
  availability.value = known
  checkingAvailability.value = !known
  try {
    const res = await readingApi.availability(bookId.value)
    availability.value = res.data
    if (res.data.kind === 'full' && book.value && !book.value.pageCount) {
      book.value = { ...book.value, pageCount: res.data.full?.pageCount ?? null }
    }
  } catch {
    availability.value = known ?? { kind: 'none', external: {} }
  } finally {
    checkingAvailability.value = false
  }
}

const loadCachedInsight = async () => {
  if (!insightsEnabled.value || !shelfItem.value) return
  try {
    const res = await aiApi.getBookInsight(bookId.value)
    if (res.data?.cached) insight.value = res.data
  } catch {
    insight.value = null
  }
}

const fetchInsight = async (refresh = false) => {
  loadingInsight.value = true
  insightError.value = ''
  try {
    await ensureRegistered()
    const res = await aiApi.getBookInsight(bookId.value, refresh)
    insight.value = res.data
  } catch (error) {
    insightError.value = getApiErrorMessage(error, 'Não foi possível gerar os insights agora.')
  } finally {
    loadingInsight.value = false
  }
}

const updateShelf = async (status: ShelfStatus) => {
  if (!book.value || savingShelf.value || status === shelfStatus.value) return
  savingShelf.value = true
  try {
    await ensureRegistered()
    let nextPages = pagesRead.value
    if (status === 'Lido') nextPages = pageCount.value ?? pagesRead.value
    if (status === 'Quero Ler') nextPages = 0
    const res = await shelfApi.save({ bookId: bookId.value, status, pagesRead: nextPages })
    shelfItem.value = { ...res.data, book: shelfItem.value?.book ?? res.data.book }
    pagesRead.value = nextPages
    toast.success(`Estante atualizada: ${status}.`)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Erro ao atualizar a estante.'))
  } finally {
    savingShelf.value = false
  }
}

const removeFromShelf = async () => {
  if (!shelfItem.value) return
  const confirmed = await confirmDialog({
    title: 'Remover da estante?',
    message: 'O progresso de leitura deste livro será apagado. Suas resenhas continuam publicadas.',
    confirmLabel: 'Remover',
    cancelLabel: 'Manter',
    tone: 'danger',
    image: mascotAlert,
  })
  if (!confirmed) return
  savingShelf.value = true
  try {
    await shelfApi.remove(bookId.value)
    shelfItem.value = null
    pagesRead.value = 0
    toast.info('Livro removido da estante.')
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível remover o livro.'))
  } finally {
    savingShelf.value = false
  }
}

const saveProgress = async () => {
  if (!book.value) return
  if (pageCount.value && pagesRead.value > pageCount.value) {
    toast.error(`O número de páginas lidas não pode passar de ${pageCount.value}.`)
    return
  }
  if (pagesRead.value < 0) pagesRead.value = 0
  savingShelf.value = true
  try {
    await ensureRegistered()
    const finished = Boolean(pageCount.value && pagesRead.value >= pageCount.value)
    const status: ShelfStatus = finished ? 'Lido' : 'Lendo'
    const res = await shelfApi.save({ bookId: bookId.value, status, pagesRead: pagesRead.value })
    shelfItem.value = { ...res.data, book: shelfItem.value?.book ?? res.data.book }
    toast.success(finished ? 'Leitura concluída! Livro movido para “Lidos”.' : 'Progresso de leitura atualizado.')
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Erro ao salvar o progresso.'))
  } finally {
    savingShelf.value = false
  }
}

const load = async () => {
  insight.value = null
  availability.value = null
  await fetchBook()
  if (!book.value) return
  loadAvailability()
  await Promise.all([fetchShelf(), fetchReviews()])
  await loadCachedInsight()
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Detalhes do livro" back="/estante" compact />

    <div v-if="loading" class="space-y-6" aria-busy="true">
      <div class="card flex flex-col gap-6 p-6 md:flex-row">
        <div class="skeleton mx-auto h-60 w-40 shrink-0 md:mx-0"></div>
        <div class="flex-1 space-y-4">
          <div class="skeleton h-8 w-2/3"></div>
          <div class="skeleton h-5 w-1/3"></div>
          <div class="skeleton h-4 w-1/2"></div>
          <div class="skeleton h-11 w-full max-w-md"></div>
        </div>
      </div>
      <div class="card space-y-3 p-6">
        <div class="skeleton h-4 w-24"></div>
        <div class="skeleton h-4 w-full"></div>
        <div class="skeleton h-4 w-full"></div>
        <div class="skeleton h-4 w-3/4"></div>
      </div>
    </div>

    <EmptyState v-else-if="!book" title="Não conseguimos abrir este livro." :description="errorMessage" :image="mascotReading">
      <button type="button" class="btn btn-primary btn-sm" @click="load">Tentar novamente</button>
      <RouterLink to="/explorar" class="btn btn-secondary btn-sm">Voltar ao Explorar</RouterLink>
    </EmptyState>

    <template v-else>
      <section class="rounded-3xl bg-hero p-6 text-hero-fg shadow-card md:p-8">
        <div class="flex flex-col items-center gap-6 text-center md:flex-row md:items-start md:text-left">
          <ZoomableCover :src="book.cover" :title="book.title" :author="book.author" size-class="w-36 h-52 md:w-40 md:h-60" rounded="rounded-2xl" />
          <div class="min-w-0 flex-1 space-y-4">
            <div>
              <h2 class="text-2xl font-bold leading-tight tracking-tight md:text-3xl lg:text-4xl">{{ displayTitle }}</h2>
              <p class="mt-1.5 text-base text-hero-muted">{{ book.author }}</p>
              <p v-if="checkingAvailability" class="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-hero-muted" role="status">
                <span class="thinking-dot inline-block h-1.5 w-1.5 rounded-full bg-accent"></span>
                Verificando se dá para ler aqui
              </p>
              <p
                v-else-if="availability"
                class="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                :class="readingKind === 'full' ? 'bg-accent text-accent-fg' : readingKind === 'sample' ? 'bg-hero-fg/15 text-hero-fg' : 'bg-hero-fg/10 text-hero-muted'"
                :title="readingLabels.description"
              >
                <AppIcon :name="readingKind === 'none' ? 'book-open' : 'check-circle'" class="h-3.5 w-3.5" />
                {{ readingLabels.badge }}
              </p>
            </div>

            <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-hero-muted md:justify-start">
              <span v-if="book.rating" class="flex items-center gap-1.5">
                <StarRating :model-value="book.rating" readonly size="xs" />
                <span class="font-bold text-hero-fg">{{ book.rating }}</span>
                <span v-if="book.ratingsCount">({{ book.ratingsCount.toLocaleString('pt-BR') }} no catálogo)</span>
              </span>
              <span v-if="communityAverage" class="flex items-center gap-1.5">
                <AppIcon name="users" class="h-4 w-4" />
                <span class="font-bold text-hero-fg">{{ communityAverage }}</span>
                <span>no Readex ({{ reviews.length }})</span>
              </span>
            </div>

            <div v-if="displayCategories.length" class="flex flex-wrap justify-center gap-2 md:justify-start">
              <span v-for="(tag, index) in displayCategories" :key="index" class="rounded-full border border-hero-fg/15 bg-hero-fg/10 px-3 py-1 text-xs font-semibold">
                {{ tag }}
              </span>
            </div>

            <div class="space-y-3 pt-1">
              <div class="flex flex-wrap items-center justify-center gap-2 md:justify-start" role="group" aria-label="Status na estante">
                <button
                  v-for="status in SHELF_STATUSES"
                  :key="status"
                  type="button"
                  :disabled="savingShelf"
                  :aria-pressed="shelfStatus === status"
                  class="btn btn-sm border border-hero-fg/20"
                  :class="shelfStatus === status ? 'bg-accent text-accent-fg border-transparent' : 'bg-hero-fg/10 text-hero-fg hover:bg-hero-fg/20'"
                  @click="updateShelf(status)"
                >
                  <AppIcon v-if="shelfStatus === status" name="check" class="h-4 w-4" />
                  {{ status }}
                </button>
                <button v-if="shelfItem" type="button" :disabled="savingShelf" class="btn btn-sm text-hero-muted hover:text-hero-fg" @click="removeFromShelf">
                  Remover
                </button>
              </div>

              <div class="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <RouterLink
                  v-if="readingKind !== 'none' || shelfStatus === 'Lendo' || shelfStatus === 'Quero Ler'"
                  :to="`/ler/${bookId}`"
                  class="btn btn-sm"
                  :class="readingKind === 'none' ? 'bg-hero-fg/10 text-hero-fg hover:bg-hero-fg/20' : 'btn-accent'"
                >
                  <AppIcon :name="readingKind === 'full' ? 'book-open' : 'play'" class="h-4 w-4" />
                  {{ readingLabels.action }}
                </RouterLink>
                <RouterLink :to="`/livro/${bookId}/resenha`" class="btn btn-sm bg-hero-fg text-hero hover:brightness-95">
                  <AppIcon name="pencil" class="h-4 w-4" />
                  {{ myReview ? 'Editar minha resenha' : 'Escrever resenha' }}
                </RouterLink>
                <button
                  v-if="translation.available.value"
                  type="button"
                  class="btn btn-sm border border-hero-fg/20 bg-hero-fg/10 text-hero-fg hover:bg-hero-fg/20"
                  :aria-pressed="translation.active.value"
                  @click="translation.toggle"
                >
                  <AppIcon name="language" class="h-4 w-4" />
                  {{ translation.active.value ? 'Ver original' : 'Traduzir' }}
                </button>
              </div>
              <p v-if="translation.active.value" role="status" class="text-xs font-semibold text-hero-muted">{{ translation.notice.value }}</p>
            </div>
          </div>
        </div>
      </section>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="space-y-6 lg:col-span-1">
          <section v-if="meta.length" class="card p-5" aria-labelledby="info-title">
            <h2 id="info-title" class="section-title mb-3">Informações</h2>
            <dl class="divide-y divide-border">
              <div v-for="item in meta" :key="item.label" class="flex items-center justify-between gap-4 py-2.5 text-sm">
                <dt class="font-semibold text-fg-muted">{{ item.label }}</dt>
                <dd class="truncate text-right font-bold text-fg">{{ item.value }}</dd>
              </div>
            </dl>
          </section>

          <section v-if="shelfStatus === 'Lendo'" class="card space-y-4 p-5" aria-labelledby="progress-title">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 id="progress-title" class="section-title">Seu progresso</h2>
                <p class="mt-2 text-lg font-bold text-fg">
                  {{ pagesRead }}<span v-if="pageCount" class="text-sm font-semibold text-fg-muted"> / {{ pageCount }} páginas</span>
                  <span v-else class="text-sm font-semibold text-fg-muted"> páginas lidas</span>
                </p>
                <p v-if="pagesLeft !== null" class="text-xs font-semibold text-fg-muted">{{ pagesLeft }} páginas restantes</p>
              </div>
              <span v-if="pageCount" class="text-sm font-bold text-gold">{{ progress }}%</span>
            </div>
            <ProgressBar v-if="pageCount" :value="progress" label="Progresso da leitura" />
            <div class="space-y-3">
              <label class="block">
                <span class="label">Atualizar páginas lidas</span>
                <div class="flex items-center gap-3">
                  <input
                    v-if="pageCount"
                    v-model.number="pagesRead"
                    type="range"
                    min="0"
                    :max="pageCount"
                    class="h-2 flex-1 cursor-pointer accent-accent"
                    aria-label="Páginas lidas"
                  />
                  <input v-model.number="pagesRead" type="number" min="0" :max="pageCount ?? undefined" class="input w-24 py-2 text-center text-sm" aria-label="Páginas lidas em número" />
                </div>
              </label>
              <button type="button" :disabled="savingShelf" class="btn btn-primary btn-sm w-full" @click="saveProgress">
                {{ savingShelf ? 'Salvando...' : 'Salvar progresso' }}
              </button>
            </div>
          </section>

          <section v-else-if="shelfItem" class="card p-5" aria-labelledby="shelf-title">
            <h2 id="shelf-title" class="section-title">Na sua estante</h2>
            <p class="mt-2 text-sm font-bold text-fg">{{ shelfItem.status }}</p>
            <p class="text-xs font-semibold text-fg-muted">
              {{ shelfItem.status === 'Lido' ? `Concluído em ${formatDate(finishedDate(shelfItem))}` : `Adicionado em ${formatDate(shelfItem.createdAt)}` }}
            </p>
          </section>
        </div>

        <div class="space-y-6 lg:col-span-2">
          <section class="card p-6" aria-labelledby="synopsis-title">
            <h2 id="synopsis-title" class="section-title mb-3">Sinopse</h2>
            <p v-if="book.description" class="whitespace-pre-line text-sm leading-relaxed text-fg-muted">{{ synopsisText }}</p>
            <p v-else class="text-sm font-medium text-fg-muted">Este livro ainda não tem sinopse no catálogo.</p>
            <button v-if="synopsisIsLong" type="button" class="mt-3 text-xs font-bold text-primary hover:underline" @click="synopsisExpanded = !synopsisExpanded">
              {{ synopsisExpanded ? 'Mostrar menos' : 'Continuar lendo' }}
            </button>
          </section>

          <section v-if="insightsEnabled" class="rounded-2xl bg-hero p-6 text-hero-fg shadow-card" aria-labelledby="ai-insights-title">
            <div class="flex items-start justify-between gap-4">
              <div>
                <h2 id="ai-insights-title" class="text-xs font-bold uppercase tracking-widest text-accent">Insights com IA</h2>
                <p class="mt-1 text-xs font-medium text-hero-muted">Resumo sem spoilers, temas e perguntas para a sua resenha.</p>
              </div>
              <MascotImage :src="mascotReading" size-class="h-12 w-12" />
            </div>

            <div v-if="!insight && !loadingInsight" class="mt-4 space-y-3">
              <p v-if="insightError" role="alert" class="text-xs font-semibold text-danger">{{ insightError }}</p>
              <button type="button" class="btn btn-accent btn-sm" @click="fetchInsight()">
                <AppIcon name="sparkles" class="h-4 w-4" />
                Gerar insights deste livro
              </button>
            </div>

            <div v-else-if="loadingInsight" class="mt-4 space-y-3" role="status" aria-label="Gerando insights">
              <div class="skeleton h-4 w-full bg-hero-fg/10"></div>
              <div class="skeleton h-4 w-5/6 bg-hero-fg/10"></div>
              <div class="skeleton h-4 w-2/3 bg-hero-fg/10"></div>
              <p class="flex items-center gap-1 text-xs font-semibold text-hero-muted">
                <span class="thinking-dot inline-block h-1.5 w-1.5 rounded-full bg-accent"></span>
                <span class="thinking-dot inline-block h-1.5 w-1.5 rounded-full bg-accent"></span>
                <span class="thinking-dot inline-block h-1.5 w-1.5 rounded-full bg-accent"></span>
                <span class="ml-1">Lendo o livro por você</span>
              </p>
            </div>

            <div v-else-if="insight" class="mt-4 space-y-5">
              <p class="text-sm leading-relaxed">{{ translation.shown(insight.summary) }}</p>

              <div class="flex flex-wrap gap-2">
                <span v-for="theme in insight.themes" :key="theme" class="rounded-full border border-hero-fg/20 bg-hero-fg/10 px-3 py-1 text-[11px] font-bold">
                  {{ translation.shown(theme) }}
                </span>
              </div>

              <div class="grid gap-4 sm:grid-cols-2">
                <div class="space-y-1">
                  <h3 class="text-[11px] font-bold uppercase tracking-widest text-accent">Para quem é</h3>
                  <p class="text-xs leading-relaxed text-hero-muted">{{ translation.shown(insight.idealFor) }}</p>
                </div>
                <div class="space-y-1">
                  <h3 class="text-[11px] font-bold uppercase tracking-widest text-accent">Dica de leitura</h3>
                  <p class="text-xs leading-relaxed text-hero-muted">{{ translation.shown(insight.readingTip) }}</p>
                </div>
              </div>

              <div class="space-y-2">
                <h3 class="text-[11px] font-bold uppercase tracking-widest text-accent">Para discutir ou resenhar</h3>
                <ol class="list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-hero-muted">
                  <li v-for="question in insight.discussionQuestions" :key="question">{{ translation.shown(question) }}</li>
                </ol>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-hero-fg/10 pt-3">
                <AiBadge tone="onDark" label="Gerado por IA. Pode conter imprecisões." />
                <button type="button" class="text-xs font-bold text-accent hover:underline" @click="fetchInsight(true)">Gerar novamente</button>
              </div>
            </div>
          </section>

          <section class="space-y-4" aria-labelledby="reviews-title">
            <div class="flex items-center justify-between">
              <h2 id="reviews-title" class="section-title">Resenhas da comunidade</h2>
              <span class="text-xs font-semibold text-fg-muted">{{ reviews.length }} {{ reviews.length === 1 ? 'resenha' : 'resenhas' }}</span>
            </div>

            <div v-if="loadingReviews" class="grid gap-4 md:grid-cols-2" aria-busy="true">
              <div v-for="n in 2" :key="n" class="card space-y-3 p-4">
                <div class="flex items-center gap-3">
                  <div class="skeleton h-9 w-9 rounded-full"></div>
                  <div class="skeleton h-4 w-28"></div>
                </div>
                <div class="skeleton h-4 w-full"></div>
                <div class="skeleton h-4 w-2/3"></div>
              </div>
            </div>

            <EmptyState v-else-if="reviews.length === 0" title="Ninguém resenhou este livro ainda." description="Seja a primeira pessoa a compartilhar o que achou." compact>
              <RouterLink :to="`/livro/${bookId}/resenha`" class="btn btn-primary btn-sm">Escrever resenha</RouterLink>
            </EmptyState>

            <div v-else class="grid gap-4 md:grid-cols-2">
              <article
                v-for="(review, index) in reviews"
                :key="review.id"
                v-reveal="Math.min(index, 6)"
                class="card flex flex-col gap-3 p-4"
                :class="review.userId === userId ? 'border-primary/40' : ''"
              >
                <div class="flex items-center gap-3">
                  <UserAvatar :src="review.user?.avatarUrl" :name="review.user?.name || 'Leitor'" size-class="h-9 w-9" />
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-bold text-fg">
                      {{ review.user?.name || 'Leitor' }}
                      <span v-if="review.userId === userId" class="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">você</span>
                    </p>
                    <p class="text-[11px] font-semibold text-fg-muted">{{ formatDate(review.createdAt) }}</p>
                  </div>
                  <StarRating :model-value="review.rating" readonly size="xs" />
                </div>
                <p v-if="review.comment" class="text-sm leading-relaxed text-fg-muted">{{ translation.shown(review.comment) }}</p>
                <p v-else class="text-xs font-medium italic text-fg-muted">Avaliação sem comentário.</p>
              </article>
            </div>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
