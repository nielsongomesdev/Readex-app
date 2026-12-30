<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getApiErrorMessage } from '@/services/api'
import { reviewsApi, type Review } from '@/services/reviews'
import { shelfApi, shelfItemToBook, type ShelfBook } from '@/services/shelf'
import { usersApi, type PublicUserDetails } from '@/services/users'
import { avatarUrl, bio, handle, name, userId } from '@/store/userStore'
import { useToast } from '@/composables/useToast'
import PageHeader from '@/components/ui/PageHeader.vue'
import BookCover from '@/components/ui/BookCover.vue'
import StarRating from '@/components/ui/StarRating.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FollowListModal, { type FollowListKind } from '@/components/profile/FollowListModal.vue'
import mascotProfile from '@/assets/images/mascote-2.png'

type ProfileTab = 'Lendo' | 'Lido' | 'Quero Ler' | 'resenhas'

interface Activity {
  id: string
  action: string
  target: string
  bookId: string
  detail: string
  time: Date
}

const route = useRoute()
const toast = useToast()

const viewedId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const isOwn = computed(() => !viewedId.value || viewedId.value === userId.value)

const loading = ref(true)
const errorMessage = ref('')
const other = ref<PublicUserDetails | null>(null)
const following = ref(false)
const followPending = ref(false)

const shelf = ref<ShelfBook[]>([])
const reviews = ref<Review[]>([])
const followersCount = ref(0)
const followingCount = ref(0)
const activeTab = ref<ProfileTab>('Lendo')
const openFollowList = ref<FollowListKind | null>(null)

const header = computed(() => {
  if (isOwn.value) {
    return { name: name.value || 'Leitor', handle: handle.value, bio: bio.value, avatar: avatarUrl.value }
  }
  return {
    name: other.value?.name ?? 'Leitor',
    handle: other.value?.handle ? `@${other.value.handle}` : '',
    bio: other.value?.bio ?? '',
    avatar: other.value?.avatarUrl ?? '',
  }
})

const counts = computed(() => ({
  read: isOwn.value ? shelf.value.filter((book) => book.status === 'Lido').length : null,
  reviews: reviews.value.length,
  followers: isOwn.value ? followersCount.value : (other.value?.followersCount ?? 0),
  following: isOwn.value ? followingCount.value : (other.value?.followingCount ?? 0),
}))

const profileId = computed(() => (isOwn.value ? userId.value : viewedId.value))

const followLists = computed<{ kind: FollowListKind; label: string; count: number }[]>(() => [
  { kind: 'followers', label: 'Seguidores', count: counts.value.followers },
  { kind: 'following', label: 'Seguindo', count: counts.value.following },
])

const tabs = computed<{ id: ProfileTab; name: string; count: number }[]>(() => {
  if (!isOwn.value) return [{ id: 'resenhas', name: 'Resenhas', count: reviews.value.length }]
  return [
    { id: 'Lendo', name: 'Lendo', count: shelf.value.filter((book) => book.status === 'Lendo').length },
    { id: 'Lido', name: 'Lidos', count: shelf.value.filter((book) => book.status === 'Lido').length },
    { id: 'Quero Ler', name: 'Quero ler', count: shelf.value.filter((book) => book.status === 'Quero Ler').length },
    { id: 'resenhas', name: 'Resenhas', count: reviews.value.length },
  ]
})

const visibleBooks = computed(() => shelf.value.filter((book) => book.status === activeTab.value))

const activities = computed<Activity[]>(() => {
  const fromShelf = shelf.value
    .filter((book) => book.status !== 'Quero Ler')
    .map((book) => ({
      id: `shelf-${book.id}`,
      action: book.status === 'Lendo' ? 'Começou a ler' : 'Concluiu',
      target: book.title,
      bookId: book.id,
      detail: '',
      time: new Date(book.updatedAt),
    }))
  const fromReviews = reviews.value.map((review) => ({
    id: `review-${review.id}`,
    action: 'Avaliou',
    target: review.book?.title ?? 'um livro',
    bookId: review.bookId,
    detail: `${review.rating}/5`,
    time: new Date(review.createdAt),
  }))
  return [...fromShelf, ...fromReviews].sort((a, b) => b.time.getTime() - a.time.getTime()).slice(0, 6)
})

const formatTimeAgo = (date: Date) => {
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000)
  if (minutes < 60) return `há ${Math.max(1, minutes)} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
  return date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}

const loadOwnProfile = async () => {
  const [shelfRes, reviewsRes, followersRes, followingRes] = await Promise.all([
    shelfApi.list(),
    reviewsApi.list({ userId: 'me', limit: 100 }),
    usersApi.followers().catch(() => ({ data: [] })),
    usersApi.following().catch(() => ({ data: [] })),
  ])
  shelf.value = (shelfRes.data || []).map(shelfItemToBook)
  reviews.value = reviewsRes.data || []
  followersCount.value = followersRes.data.length
  followingCount.value = followingRes.data.length
  activeTab.value = 'Lendo'
}

const loadOtherProfile = async () => {
  const [userRes, reviewsRes, followingRes] = await Promise.all([
    usersApi.get(viewedId.value),
    reviewsApi.list({ userId: viewedId.value, limit: 100 }),
    usersApi.following().catch(() => ({ data: [] })),
  ])
  other.value = userRes.data
  reviews.value = reviewsRes.data || []
  following.value = followingRes.data.some((edge) => edge.followingId === viewedId.value)
  activeTab.value = 'resenhas'
}

const load = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    if (isOwn.value) await loadOwnProfile()
    else await loadOtherProfile()
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar o perfil.')
  } finally {
    loading.value = false
  }
}

const toggleFollow = async () => {
  if (!other.value || followPending.value) return
  const previous = following.value
  following.value = !previous
  followPending.value = true
  try {
    if (following.value) await usersApi.follow(other.value.id)
    else await usersApi.unfollow(other.value.id)
    other.value.followersCount += following.value ? 1 : -1
  } catch (error) {
    following.value = previous
    toast.error(getApiErrorMessage(error, 'Não foi possível atualizar quem você segue.'))
  } finally {
    followPending.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="isOwn ? 'Meu perfil' : 'Perfil do leitor'" :back="isOwn ? '' : '/comunidade'" compact>
      <template v-if="isOwn" #actions>
        <RouterLink to="/configuracoes?edit=1" class="btn btn-secondary btn-sm">
          <AppIcon name="pencil" class="h-4 w-4" />
          Editar perfil
        </RouterLink>
      </template>
    </PageHeader>

    <div v-if="loading" class="space-y-6" aria-busy="true">
      <div class="card flex items-center gap-5 p-6">
        <div class="skeleton h-20 w-20 rounded-full"></div>
        <div class="flex-1 space-y-2"><div class="skeleton h-6 w-48"></div><div class="skeleton h-4 w-24"></div><div class="skeleton h-4 w-72"></div></div>
      </div>
      <div class="grid grid-cols-3 gap-3 sm:grid-cols-6"><div v-for="n in 6" :key="n" class="skeleton aspect-[2/3] w-full"></div></div>
    </div>

    <EmptyState v-else-if="errorMessage" title="Não foi possível carregar o perfil." :description="errorMessage" :image="mascotProfile">
      <button type="button" class="btn btn-primary btn-sm" @click="load">Tentar novamente</button>
    </EmptyState>

    <template v-else>
      <section class="rounded-3xl bg-hero p-6 text-hero-fg shadow-card md:p-8">
        <div class="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
          <UserAvatar :src="header.avatar" :name="header.name" size-class="h-24 w-24 border-2 border-hero-fg/20 text-2xl" />
          <div class="min-w-0 flex-1 space-y-1">
            <h2 class="truncate text-2xl font-bold leading-tight text-accent">{{ header.name }}</h2>
            <p v-if="header.handle" class="text-sm font-semibold text-hero-muted">{{ header.handle }}</p>
            <p class="max-w-xl text-sm leading-relaxed text-hero-muted">{{ header.bio || (isOwn ? 'Adicione uma biografia para se apresentar à comunidade.' : 'Este leitor ainda não escreveu uma biografia.') }}</p>
          </div>
          <div class="flex flex-col items-center gap-4 sm:items-end">
            <button
              v-if="!isOwn"
              type="button"
              :disabled="followPending"
              class="btn btn-sm"
              :class="following ? 'bg-hero-fg/10 text-hero-fg hover:bg-hero-fg/20' : 'bg-accent text-accent-fg hover:brightness-95'"
              :aria-pressed="following"
              @click="toggleFollow"
            >
              {{ following ? 'Seguindo' : 'Seguir' }}
            </button>
            <dl class="flex items-center gap-6">
              <div v-if="counts.read !== null" class="text-center">
                <dd class="text-2xl font-bold leading-none" v-count-up="counts.read"></dd>
                <dt class="mt-1 text-[10px] font-semibold uppercase tracking-wider text-hero-muted">Lidos</dt>
              </div>
              <div class="text-center">
                <dd class="text-2xl font-bold leading-none" v-count-up="counts.reviews"></dd>
                <dt class="mt-1 text-[10px] font-semibold uppercase tracking-wider text-hero-muted">Resenhas</dt>
              </div>
              <div v-for="list in followLists" :key="list.kind" class="group relative text-center">
                <dd class="text-2xl font-bold leading-none transition group-hover:text-accent" v-count-up="list.count"></dd>
                <dt class="mt-1 text-[10px] font-semibold uppercase tracking-wider text-hero-muted">
                  <button
                    type="button"
                    class="cursor-pointer uppercase tracking-wider underline-offset-2 after:absolute after:-inset-2 after:rounded-xl after:content-[''] focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring group-hover:underline"
                    aria-haspopup="dialog"
                    :aria-label="`Ver ${list.label.toLowerCase()}: ${list.count}`"
                    @click="openFollowList = list.kind"
                  >
                    {{ list.label }}
                  </button>
                </dt>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div class="flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label="Seções do perfil">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          class="chip shrink-0"
          :class="activeTab === tab.id ? 'chip-active' : ''"
          @click="activeTab = tab.id"
        >
          {{ tab.name }}
          <span class="rounded-full px-1.5 text-[10px]" :class="activeTab === tab.id ? 'bg-ink-fg/20' : 'bg-surface-3'">{{ tab.count }}</span>
        </button>
      </div>

      <section v-if="activeTab !== 'resenhas'" aria-live="polite">
        <EmptyState v-if="visibleBooks.length === 0" title="Nenhum livro nesta categoria." description="Os livros aparecem aqui conforme você atualiza sua estante." compact>
          <RouterLink to="/explorar" class="btn btn-secondary btn-sm">Explorar livros</RouterLink>
        </EmptyState>
        <div v-else class="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 lg:gap-5">
          <RouterLink
            v-for="(book, index) in visibleBooks"
            :key="book.id"
            v-reveal="Math.min(index, 8)"
            :to="`/livro/${book.id}`"
            class="group flex min-w-0 flex-col rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BookCover :src="book.cover" :title="book.title" size-class="w-full aspect-[2/3] h-auto" rounded="rounded-xl" />
            <span class="mt-2 truncate text-xs font-bold text-fg transition group-hover:text-primary">{{ book.title }}</span>
            <span class="truncate text-[11px] font-semibold text-fg-muted">{{ book.author }}</span>
          </RouterLink>
        </div>
      </section>

      <section v-else aria-live="polite">
        <EmptyState v-if="reviews.length === 0" :title="isOwn ? 'Você ainda não publicou resenhas.' : 'Este leitor ainda não publicou resenhas.'" :description="isOwn ? 'Conte à comunidade o que achou dos livros que leu.' : ''" compact>
          <RouterLink v-if="isOwn" to="/estante" class="btn btn-secondary btn-sm">Ir para a estante</RouterLink>
        </EmptyState>
        <div v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <article v-for="(review, index) in reviews" :key="review.id" v-reveal="Math.min(index, 8)" class="card flex flex-col gap-3 p-4">
            <div class="flex gap-3">
              <RouterLink :to="`/livro/${review.bookId}`" class="shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <BookCover :src="review.book?.coverUrl" :title="review.book?.title ?? 'Livro'" size-class="w-12 h-[72px]" rounded="rounded-md" />
              </RouterLink>
              <div class="min-w-0 flex-1">
                <RouterLink :to="`/livro/${review.bookId}`" class="block truncate text-sm font-bold text-fg hover:text-primary">{{ review.book?.title ?? 'Livro' }}</RouterLink>
                <p class="truncate text-[11px] font-semibold text-fg-muted">{{ review.book?.author }}</p>
                <StarRating :model-value="review.rating" readonly size="xs" class="mt-1.5" />
              </div>
            </div>
            <p v-if="review.comment" class="line-clamp-4 text-xs leading-relaxed text-fg-muted">{{ review.comment }}</p>
            <RouterLink v-if="isOwn" :to="`/livro/${review.bookId}/resenha`" class="mt-auto self-start text-xs font-bold text-primary hover:underline">Editar</RouterLink>
          </article>
        </div>
      </section>

      <FollowListModal :user-id="profileId" :kind="openFollowList" :is-own="isOwn" @close="openFollowList = null" />

      <section v-if="isOwn" class="space-y-3" aria-labelledby="activity-title">
        <h2 id="activity-title" class="section-title">Atividade recente</h2>
        <EmptyState v-if="activities.length === 0" title="Nenhuma atividade registrada ainda." compact :dashed="false" />
        <ul v-else class="card divide-y divide-border">
          <li v-for="activity in activities" :key="activity.id" class="flex items-center justify-between gap-4 px-4 py-3">
            <p class="min-w-0 text-sm text-fg">
              <span class="text-fg-muted">{{ activity.action }}</span>
              <RouterLink :to="`/livro/${activity.bookId}`" class="ml-1 font-bold hover:text-primary">{{ activity.target }}</RouterLink>
              <span v-if="activity.detail" class="ml-1 text-fg-muted">com {{ activity.detail }}</span>
            </p>
            <span class="shrink-0 text-xs font-semibold text-fg-muted">{{ formatTimeAgo(activity.time) }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
