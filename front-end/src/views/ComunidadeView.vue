<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getApiErrorMessage } from '@/services/api'
import { reviewsApi, type Review } from '@/services/reviews'
import { usersApi, type PublicUser } from '@/services/users'
import { userId as currentUserId } from '@/store/userStore'
import { pop } from '@/lib/motion'
import { useToast } from '@/composables/useToast'
import PageHeader from '@/components/ui/PageHeader.vue'
import BookCover from '@/components/ui/BookCover.vue'
import StarRating from '@/components/ui/StarRating.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotCommunity from '@/assets/images/mascote-6.png'

type FeedTab = 'todos' | 'seguindo'

const toast = useToast()

const activeTab = ref<FeedTab>('todos')
const reviews = ref<Review[]>([])
const loading = ref(true)
const errorMessage = ref('')

const people = ref<(PublicUser & { following: boolean; pending: boolean })[]>([])
const loadingPeople = ref(true)

const tabs: { id: FeedTab; name: string }[] = [
  { id: 'todos', name: 'Todos' },
  { id: 'seguindo', name: 'Seguindo' },
]

const isLiked = (review: Review) => (review.likes ?? []).some((like) => like.userId === currentUserId.value)

const trendingBooks = computed(() => {
  const counts = new Map<string, { id: string; title: string; author: string; coverUrl: string | null; count: number }>()
  for (const review of reviews.value) {
    if (!review.book) continue
    const entry = counts.get(review.book.id) ?? { ...review.book, coverUrl: review.book.coverUrl ?? null, count: 0 }
    entry.count += 1
    counts.set(review.book.id, entry)
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 4)
})

const formatTime = (value: string) => {
  const diffMs = Date.now() - new Date(value).getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
  return new Date(value).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}

let feedRequestId = 0

const fetchReviews = async () => {
  const currentRequest = ++feedRequestId
  loading.value = true
  errorMessage.value = ''
  try {
    const res = await reviewsApi.list({ following: activeTab.value === 'seguindo', limit: 50 })
    if (currentRequest !== feedRequestId) return
    reviews.value = res.data || []
  } catch (error) {
    if (currentRequest !== feedRequestId) return
    reviews.value = []
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar o feed.')
  } finally {
    if (currentRequest === feedRequestId) loading.value = false
  }
}

const fetchPeople = async () => {
  loadingPeople.value = true
  try {
    const [usersRes, followingRes] = await Promise.all([usersApi.list(), usersApi.following()])
    const followingIds = new Set((followingRes.data || []).map((edge) => edge.followingId))
    people.value = (usersRes.data || [])
      .filter((user) => user.id !== currentUserId.value)
      .map((user) => ({ ...user, following: followingIds.has(user.id), pending: false }))
  } catch {
    people.value = []
  } finally {
    loadingPeople.value = false
  }
}

const selectTab = (tab: FeedTab) => {
  if (activeTab.value === tab) return
  activeTab.value = tab
  fetchReviews()
}

const toggleFollow = async (person: (typeof people.value)[number]) => {
  if (person.pending) return
  const previous = person.following
  person.following = !previous
  person.pending = true
  try {
    if (person.following) await usersApi.follow(person.id)
    else await usersApi.unfollow(person.id)
    if (activeTab.value === 'seguindo') fetchReviews()
  } catch (error) {
    person.following = previous
    toast.error(getApiErrorMessage(error, 'Não foi possível atualizar quem você segue.'))
  } finally {
    person.pending = false
  }
}

const toggleLike = async (review: Review, event: MouseEvent) => {
  const icon = (event.currentTarget as HTMLElement | null)?.querySelector('svg')
  const liked = isLiked(review)
  const likes = review.likes ?? []
  review.likes = liked ? likes.filter((like) => like.userId !== currentUserId.value) : [...likes, { userId: currentUserId.value }]
  if (!liked) pop(icon)
  try {
    const res = await reviewsApi.toggleLike(review.id)
    if (res.data.liked !== !liked) {
      review.likes = res.data.liked ? [...(review.likes ?? []), { userId: currentUserId.value }] : (review.likes ?? []).filter((like) => like.userId !== currentUserId.value)
    }
  } catch (error) {
    review.likes = likes
    toast.error(getApiErrorMessage(error, 'Não foi possível curtir agora.'))
  }
}

const share = async (review: Review) => {
  const url = `${window.location.origin}/livro/${review.bookId}`
  const text = `${review.user?.name || 'Um leitor'} avaliou “${review.book?.title ?? 'um livro'}” com ${review.rating}/5 no Readex.`
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Readex', text, url })
      return
    }
    await navigator.clipboard.writeText(`${text} ${url}`)
    toast.success('Link copiado para a área de transferência.')
  } catch {
    return
  }
}

onMounted(() => {
  fetchReviews()
  fetchPeople()
})
</script>

<template>
  <div>
    <PageHeader title="Comunidade" subtitle="Veja o que outros leitores estão compartilhando." />

    <div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <section class="space-y-4 lg:col-span-2" aria-live="polite">
        <div class="flex gap-2" role="tablist" aria-label="Filtrar feed">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.id"
            class="chip"
            :class="activeTab === tab.id ? 'chip-active' : ''"
            @click="selectTab(tab.id)"
          >
            {{ tab.name }}
          </button>
        </div>

        <div v-if="loading" class="space-y-4" aria-busy="true">
          <div v-for="n in 3" :key="n" class="card space-y-3 p-5">
            <div class="flex items-center gap-3">
              <div class="skeleton h-10 w-10 rounded-full"></div>
              <div class="space-y-1.5"><div class="skeleton h-4 w-32"></div><div class="skeleton h-3 w-16"></div></div>
            </div>
            <div class="skeleton h-4 w-full"></div>
            <div class="skeleton h-4 w-5/6"></div>
            <div class="skeleton h-12 w-56"></div>
          </div>
        </div>

        <EmptyState v-else-if="errorMessage" title="O feed não carregou." :description="errorMessage" :image="mascotCommunity">
          <button type="button" class="btn btn-primary btn-sm" @click="fetchReviews">Tentar novamente</button>
        </EmptyState>

        <EmptyState
          v-else-if="reviews.length === 0"
          :title="activeTab === 'seguindo' ? 'Ninguém que você segue publicou resenhas ainda.' : 'Nenhuma resenha foi publicada na comunidade.'"
          :description="activeTab === 'seguindo' ? 'Siga mais leitores ou volte para “Todos”.' : 'Que tal ser a primeira pessoa a resenhar um livro?'"
          :image="mascotCommunity"
        >
          <RouterLink to="/estante" class="btn btn-primary btn-sm">Ir para a estante</RouterLink>
        </EmptyState>

        <article v-for="(review, index) in reviews" v-else :key="review.id" v-reveal="Math.min(index, 6)" class="card space-y-4 p-5">
          <div class="flex items-center gap-3">
            <RouterLink :to="review.userId === currentUserId ? '/perfil' : `/leitores/${review.userId}`" class="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <UserAvatar :src="review.user?.avatarUrl" :name="review.user?.name || 'Leitor'" size-class="h-10 w-10" />
            </RouterLink>
            <div class="min-w-0 flex-1">
              <RouterLink :to="review.userId === currentUserId ? '/perfil' : `/leitores/${review.userId}`" class="block truncate text-sm font-bold text-fg hover:text-primary">
                {{ review.user?.name || 'Leitor' }}
              </RouterLink>
              <p class="text-[11px] font-semibold text-fg-muted">{{ formatTime(review.createdAt) }}</p>
            </div>
            <StarRating :model-value="review.rating" readonly size="xs" />
          </div>

          <p v-if="review.comment" class="whitespace-pre-line text-sm leading-relaxed text-fg">{{ review.comment }}</p>

          <RouterLink
            v-if="review.book"
            :to="`/livro/${review.book.id}`"
            class="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-2.5 transition hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BookCover :src="review.book.coverUrl" :title="review.book.title" size-class="w-10 h-14" rounded="rounded-md" />
            <span class="min-w-0">
              <span class="block truncate text-xs font-bold text-fg">{{ review.book.title }}</span>
              <span class="block truncate text-[11px] font-semibold text-fg-muted">{{ review.book.author }}</span>
            </span>
          </RouterLink>

          <div class="flex items-center gap-2 border-t border-border pt-3 text-xs font-bold text-fg-muted">
            <button
              type="button"
              class="btn btn-ghost btn-sm gap-1.5"
              :class="isLiked(review) ? '!text-danger' : ''"
              :aria-pressed="isLiked(review)"
              :aria-label="isLiked(review) ? 'Descurtir resenha' : 'Curtir resenha'"
              @click="toggleLike(review, $event)"
            >
              <AppIcon :name="isLiked(review) ? 'heart-filled' : 'heart'" class="h-4 w-4" />
              {{ (review.likes ?? []).length }}
            </button>
            <button type="button" class="btn btn-ghost btn-sm gap-1.5" @click="share(review)">
              <AppIcon name="share" class="h-4 w-4" />
              Compartilhar
            </button>
            <RouterLink v-if="review.userId === currentUserId" :to="`/livro/${review.bookId}/resenha`" class="btn btn-ghost btn-sm ml-auto gap-1.5">
              <AppIcon name="pencil" class="h-4 w-4" />
              Editar
            </RouterLink>
          </div>
        </article>
      </section>

      <aside class="space-y-6">
        <section v-if="trendingBooks.length" class="card space-y-3 p-5" aria-labelledby="trending-title">
          <h2 id="trending-title" class="section-title">Mais resenhados</h2>
          <ul class="space-y-3">
            <li v-for="book in trendingBooks" :key="book.id">
              <RouterLink :to="`/livro/${book.id}`" class="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <BookCover :src="book.coverUrl" :title="book.title" size-class="w-10 h-14" rounded="rounded-md" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-xs font-bold text-fg hover:text-primary">{{ book.title }}</span>
                  <span class="block text-[11px] font-semibold text-fg-muted">{{ book.count }} {{ book.count === 1 ? 'resenha' : 'resenhas' }}</span>
                </span>
              </RouterLink>
            </li>
          </ul>
        </section>

        <section class="card space-y-4 p-5" aria-labelledby="people-title">
          <h2 id="people-title" class="section-title">Leitores para seguir</h2>

          <div v-if="loadingPeople" class="space-y-3" aria-busy="true">
            <div v-for="n in 3" :key="n" class="flex items-center gap-3">
              <div class="skeleton h-9 w-9 rounded-full"></div>
              <div class="flex-1 space-y-1.5"><div class="skeleton h-3.5 w-24"></div><div class="skeleton h-3 w-32"></div></div>
            </div>
          </div>

          <p v-else-if="people.length === 0" class="text-xs font-medium text-fg-muted">Nenhum outro leitor cadastrado por enquanto.</p>

          <ul v-else class="space-y-3">
            <li v-for="person in people" :key="person.id" class="flex items-center gap-3">
              <RouterLink :to="`/leitores/${person.id}`" class="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <UserAvatar :src="person.avatarUrl" :name="person.name" size-class="h-9 w-9" />
              </RouterLink>
              <div class="min-w-0 flex-1">
                <RouterLink :to="`/leitores/${person.id}`" class="block truncate text-xs font-bold text-fg hover:text-primary">{{ person.name }}</RouterLink>
                <p class="truncate text-[11px] font-semibold text-fg-muted">{{ person.handle ? `@${person.handle}` : person.bio || 'Leitor no Readex' }}</p>
              </div>
              <button
                type="button"
                :disabled="person.pending"
                class="btn btn-sm"
                :class="person.following ? 'btn-secondary' : 'btn-primary'"
                :aria-pressed="person.following"
                @click="toggleFollow(person)"
              >
                {{ person.following ? 'Seguindo' : 'Seguir' }}
              </button>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </div>
</template>
