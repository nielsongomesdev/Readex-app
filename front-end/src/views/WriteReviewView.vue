<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiErrorMessage } from '@/services/api'
import { booksApi, catalogApi, summaryToPayload, volumeToSummary, type BookSummary } from '@/services/books'
import { reviewsApi, type Review } from '@/services/reviews'
import { shelfApi, finishedDate, type ShelfItem } from '@/services/shelf'
import { aiApi, useAiStatus, type ReviewAssistResult } from '@/services/ai'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'
import PageHeader from '@/components/ui/PageHeader.vue'
import BookCover from '@/components/ui/BookCover.vue'
import StarRating from '@/components/ui/StarRating.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import AiBadge from '@/components/ui/AiBadge.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotReading from '@/assets/images/mascote-3.png'
import mascotAlert from '@/assets/images/mascote-4.png'

const COMMENT_MAX = 2000
const POLISH_MIN = 40

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { confirm: confirmDialog } = useConfirm()
const { status: aiStatus } = useAiStatus()

const bookId = String(route.params.id ?? '')
const book = ref<BookSummary | null>(null)
const shelfItem = ref<ShelfItem | null>(null)
const existingReview = ref<Review | null>(null)
const loading = ref(true)
const errorMessage = ref('')

const rating = ref(0)
const comment = ref('')
const publishing = ref(false)
const deleting = ref(false)
const ratingError = ref('')

const assist = ref<ReviewAssistResult | null>(null)
const assistLoading = ref<'' | 'questions' | 'polish'>('')
const assistError = ref('')

const assistEnabled = computed(() => Boolean(aiStatus.value?.enabled && aiStatus.value.features.includes('reviewAssist')))
const canPolish = computed(() => comment.value.trim().length >= POLISH_MIN)
const isEditing = computed(() => Boolean(existingReview.value))

const formatDate = (value: string) => new Date(value).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })

const load = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const [volumeRes, reviewRes, shelfRes] = await Promise.all([
      catalogApi.getVolume(bookId),
      reviewsApi.list({ bookId, userId: 'me', limit: 1 }).catch(() => ({ data: [] as Review[] })),
      shelfApi.list().catch(() => ({ data: [] as ShelfItem[] })),
    ])
    book.value = volumeToSummary(volumeRes.data)
    existingReview.value = reviewRes.data[0] ?? null
    shelfItem.value = shelfRes.data.find((item) => item.bookId === bookId) ?? null
    if (existingReview.value) {
      rating.value = existingReview.value.rating
      comment.value = existingReview.value.comment ?? ''
    }
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar o livro para a resenha.')
  } finally {
    loading.value = false
  }
}

const publish = async () => {
  ratingError.value = ''
  if (rating.value < 1) {
    ratingError.value = 'Escolha de 1 a 5 estrelas antes de publicar.'
    toast.mascot('Escolha uma nota em estrelas para a sua resenha.', { title: 'Falta pouco!', image: mascotAlert })
    return
  }
  if (!book.value || publishing.value) return

  publishing.value = true
  try {
    await booksApi.register(summaryToPayload(book.value))
    const payload = { rating: rating.value, comment: comment.value.trim() || null }
    if (existingReview.value) {
      await reviewsApi.update(existingReview.value.id, payload)
      toast.success('Resenha atualizada.')
    } else {
      await reviewsApi.create({ bookId, ...payload })
      toast.success('Resenha publicada na comunidade!')
    }
    router.push(`/livro/${bookId}`)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Erro ao publicar a resenha.'))
  } finally {
    publishing.value = false
  }
}

const remove = async () => {
  if (!existingReview.value) return
  const confirmed = await confirmDialog({
    title: 'Excluir sua resenha?',
    message: 'A avaliação e o comentário serão removidos da comunidade. Esta ação não pode ser desfeita.',
    confirmLabel: 'Excluir',
    cancelLabel: 'Cancelar',
    tone: 'danger',
    image: mascotAlert,
  })
  if (!confirmed) return
  deleting.value = true
  try {
    await reviewsApi.remove(existingReview.value.id)
    toast.info('Resenha excluída.')
    router.push(`/livro/${bookId}`)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível excluir a resenha.'))
  } finally {
    deleting.value = false
  }
}

const requestAssist = async (mode: 'questions' | 'polish') => {
  if (!book.value || assistLoading.value) return
  if (mode === 'polish' && !canPolish.value) return
  assistLoading.value = mode
  assistError.value = ''
  assist.value = null
  try {
    await booksApi.register(summaryToPayload(book.value))
    const res = await aiApi.reviewAssist({ bookId, draft: comment.value, rating: rating.value || 3, mode })
    assist.value = res.data
  } catch (error) {
    assistError.value = getApiErrorMessage(error, 'A IA não conseguiu ajudar agora. Tente novamente.')
  } finally {
    assistLoading.value = ''
  }
}

const applyPolished = () => {
  if (assist.value?.mode !== 'polish') return
  comment.value = assist.value.polished.slice(0, COMMENT_MAX)
  assist.value = null
  toast.success('Texto atualizado. Revise antes de publicar.')
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="isEditing ? 'Editar resenha' : 'Escrever resenha'" :back="`/livro/${bookId}`" compact />

    <div v-if="loading" class="grid gap-6 lg:grid-cols-3" aria-busy="true">
      <div class="card flex gap-4 p-5">
        <div class="skeleton h-24 w-16"></div>
        <div class="flex-1 space-y-2 py-1"><div class="skeleton h-5 w-3/4"></div><div class="skeleton h-4 w-1/2"></div></div>
      </div>
      <div class="card h-72 lg:col-span-2"><div class="skeleton m-6 h-56"></div></div>
    </div>

    <EmptyState v-else-if="!book" title="Não foi possível abrir o livro." :description="errorMessage" :image="mascotReading">
      <button type="button" class="btn btn-primary btn-sm" @click="load">Tentar novamente</button>
    </EmptyState>

    <form v-else class="grid gap-6 lg:grid-cols-3" novalidate @submit.prevent="publish">
      <div class="space-y-6 lg:col-span-1">
        <section class="card flex items-center gap-4 p-5">
          <BookCover :src="book.cover" :title="book.title" size-class="w-16 h-24" eager />
          <div class="min-w-0 flex-1">
            <h2 class="line-clamp-2 text-base font-bold leading-snug text-fg">{{ book.title }}</h2>
            <p class="mt-0.5 truncate text-xs font-semibold text-fg-muted">{{ book.author }}</p>
            <span v-if="shelfItem" class="mt-2 inline-block rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
              {{ shelfItem.status }}
            </span>
          </div>
        </section>

        <section class="card space-y-3 p-5" aria-labelledby="rating-title">
          <h3 id="rating-title" class="section-title">Sua avaliação</h3>
          <StarRating v-model="rating" size="lg" show-value label="Nota da resenha" />
          <p v-if="ratingError" role="alert" class="text-xs font-semibold text-danger">{{ ratingError }}</p>
          <p v-else class="text-xs font-medium text-fg-muted">Use as setas do teclado ou clique nas estrelas.</p>
        </section>

        <section v-if="shelfItem" class="card space-y-3 p-5" aria-labelledby="reading-title">
          <h3 id="reading-title" class="section-title">Sua leitura</h3>
          <dl class="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt class="font-semibold uppercase tracking-wide text-fg-muted">Adicionado</dt>
              <dd class="mt-1 font-bold text-fg">{{ formatDate(shelfItem.createdAt) }}</dd>
            </div>
            <div>
              <dt class="font-semibold uppercase tracking-wide text-fg-muted">{{ shelfItem.status === 'Lido' ? 'Concluído' : 'Atualizado' }}</dt>
              <dd class="mt-1 font-bold text-fg">{{ formatDate(shelfItem.status === 'Lido' ? finishedDate(shelfItem) : shelfItem.updatedAt) }}</dd>
            </div>
          </dl>
        </section>

        <section v-if="existingReview" class="card-muted p-4 text-xs text-fg-muted">
          Você publicou esta resenha em <span class="font-bold text-fg">{{ formatDate(existingReview.createdAt) }}</span>. Ao salvar, a versão anterior é substituída.
        </section>
      </div>

      <div class="space-y-6 lg:col-span-2">
        <section class="card space-y-4 p-5 md:p-6">
          <div>
            <label for="review-text" class="section-title">Sua resenha</label>
            <p class="mt-1 text-xs font-medium text-fg-muted">Conte o que marcou você, para quem recomenda e o que poderia ser melhor. Evite spoilers.</p>
          </div>
          <textarea
            id="review-text"
            v-model="comment"
            :maxlength="COMMENT_MAX"
            rows="12"
            placeholder="O que você achou do livro?"
            class="input min-h-[260px] resize-y leading-relaxed"
          ></textarea>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <span class="text-xs font-semibold text-fg-muted" aria-live="polite">{{ comment.length }}/{{ COMMENT_MAX }} caracteres</span>
            <div class="flex flex-wrap gap-2">
              <button v-if="existingReview" type="button" :disabled="deleting || publishing" class="btn btn-danger-outline btn-sm" @click="remove">
                {{ deleting ? 'Excluindo...' : 'Excluir' }}
              </button>
              <button type="submit" :disabled="publishing || deleting" class="btn btn-accent">
                {{ publishing ? 'Publicando...' : isEditing ? 'Salvar alterações' : 'Publicar resenha' }}
              </button>
            </div>
          </div>
        </section>

        <section v-if="assistEnabled" class="card space-y-4 p-5 md:p-6" aria-labelledby="assist-title">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h3 id="assist-title" class="section-title">Ajuda para escrever</h3>
              <p class="mt-1 text-xs font-medium leading-relaxed text-fg-muted">
                A IA sugere perguntas ou lapida o seu texto. A opinião e a nota continuam sendo suas.
              </p>
            </div>
            <AiBadge />
          </div>

          <div class="flex flex-wrap gap-2">
            <button type="button" :disabled="assistLoading !== ''" class="btn btn-secondary btn-sm" @click="requestAssist('questions')">
              <AppIcon name="chat" class="h-4 w-4" />
              {{ assistLoading === 'questions' ? 'Pensando...' : 'Perguntas para refletir' }}
            </button>
            <button
              type="button"
              :disabled="assistLoading !== '' || !canPolish"
              :title="canPolish ? '' : `Escreva pelo menos ${POLISH_MIN} caracteres para lapidar o texto`"
              class="btn btn-secondary btn-sm"
              @click="requestAssist('polish')"
            >
              <AppIcon name="sparkles" class="h-4 w-4" />
              {{ assistLoading === 'polish' ? 'Lapidando...' : 'Lapidar meu texto' }}
            </button>
          </div>
          <p v-if="!canPolish" class="text-[11px] font-medium text-fg-muted">Para lapidar, escreva pelo menos {{ POLISH_MIN }} caracteres do seu próprio texto.</p>

          <p v-if="assistError" role="alert" class="text-xs font-semibold text-danger">{{ assistError }}</p>

          <div v-if="assist?.mode === 'questions'" class="card-muted space-y-2 p-4">
            <p class="text-xs font-bold text-gold">Perguntas para guiar a sua resenha</p>
            <ol class="list-inside list-decimal space-y-1.5 text-sm leading-relaxed text-fg">
              <li v-for="question in assist.questions" :key="question">{{ question }}</li>
            </ol>
          </div>

          <div v-else-if="assist?.mode === 'polish'" class="card-muted space-y-3 p-4">
            <p class="text-xs font-bold text-gold">Versão lapidada</p>
            <p class="whitespace-pre-line text-sm leading-relaxed text-fg">{{ assist.polished }}</p>
            <ul v-if="assist.changes.length" class="list-inside list-disc space-y-1 text-xs text-fg-muted">
              <li v-for="change in assist.changes" :key="change">{{ change }}</li>
            </ul>
            <div class="flex flex-wrap gap-2 pt-1">
              <button type="button" class="btn btn-primary btn-sm" @click="applyPolished">Usar esta versão</button>
              <button type="button" class="btn btn-ghost btn-sm" @click="assist = null">Manter o meu texto</button>
            </div>
          </div>
        </section>
      </div>
    </form>
  </div>
</template>
