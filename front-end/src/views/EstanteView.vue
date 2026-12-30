<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getApiErrorMessage } from '@/services/api'
import { shelfApi, shelfItemToBook, type ShelfBook, type ShelfStatus } from '@/services/shelf'
import { syncPendingProgress } from '@/services/progressSync'
import PageHeader from '@/components/ui/PageHeader.vue'
import BookCover from '@/components/ui/BookCover.vue'
import ProgressBar from '@/components/ui/ProgressBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import OfflineShelf from '@/components/reading/OfflineShelf.vue'
import mascotReading from '@/assets/images/mascote-3.png'

type TabId = 'todos' | 'Lendo' | 'Quero Ler' | 'Lido'

const books = ref<ShelfBook[]>([])
const loading = ref(true)
const errorMessage = ref('')
const activeTab = ref<TabId>('todos')
const query = ref('')
const sort = ref<'recent' | 'title'>('recent')

const tabs = computed<{ id: TabId; name: string; count: number }[]>(() => [
  { id: 'todos', name: 'Todos', count: books.value.length },
  { id: 'Lendo', name: 'Lendo', count: books.value.filter((book) => book.status === 'Lendo').length },
  { id: 'Quero Ler', name: 'Quero ler', count: books.value.filter((book) => book.status === 'Quero Ler').length },
  { id: 'Lido', name: 'Lidos', count: books.value.filter((book) => book.status === 'Lido').length },
])

const normalized = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const visibleBooks = computed(() => {
  const term = normalized(query.value.trim())
  let list = books.value.filter((book) => activeTab.value === 'todos' || book.status === activeTab.value)
  if (term) list = list.filter((book) => normalized(book.title).includes(term) || normalized(book.author).includes(term))
  list = [...list].sort((a, b) =>
    sort.value === 'title'
      ? a.title.localeCompare(b.title, 'pt-BR')
      : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )
  return list
})

const statusTone: Record<ShelfStatus, string> = {
  Lendo: 'bg-accent/20 text-gold',
  'Quero Ler': 'bg-surface-3 text-fg-muted',
  Lido: 'bg-success-soft text-success',
}

const emptyCopy = computed(() => {
  if (query.value.trim()) {
    return { title: 'Nenhum livro corresponde à busca.', description: 'Tente outro título ou autor.' }
  }
  if (activeTab.value === 'Lendo') return { title: 'Nenhum livro em leitura.', description: 'Marque um livro como “Lendo” para acompanhar o progresso.' }
  if (activeTab.value === 'Quero Ler') return { title: 'Sua lista de desejos está vazia.', description: 'Salve títulos que você quer ler em breve.' }
  if (activeTab.value === 'Lido') return { title: 'Nenhum livro concluído ainda.', description: 'Quando terminar uma leitura, ela aparece aqui.' }
  return { title: 'Sua estante está vazia.', description: 'Explore o catálogo e adicione o primeiro livro.' }
})

const formatDate = (value: string) => new Date(value).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

const fetchShelf = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    await syncPendingProgress()
    const res = await shelfApi.list()
    books.value = (res.data || []).map(shelfItemToBook)
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar sua estante.')
  } finally {
    loading.value = false
  }
}

onMounted(fetchShelf)
</script>

<template>
  <div>
    <PageHeader title="Minha Estante" subtitle="Tudo o que você quer ler, está lendo ou já concluiu.">
      <template #actions>
        <RouterLink to="/explorar" class="btn btn-primary btn-sm">
          <AppIcon name="plus" class="h-4 w-4" />
          <span class="hidden sm:inline">Adicionar livro</span>
          <span class="sm:hidden">Adicionar</span>
        </RouterLink>
      </template>
    </PageHeader>

    <OfflineShelf />

    <div class="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none md:mx-0 md:px-0" role="tablist" aria-label="Filtrar estante">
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

      <div class="flex items-center gap-2">
        <label class="relative flex-1 md:w-64">
          <span class="sr-only">Buscar na estante</span>
          <AppIcon name="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
          <input v-model="query" type="search" placeholder="Buscar na estante" class="input py-2.5 pl-9 text-xs" />
        </label>
        <label class="shrink-0">
          <span class="sr-only">Ordenar por</span>
          <select v-model="sort" class="input w-auto py-2.5 pr-8 text-xs">
            <option value="recent">Recentes</option>
            <option value="title">Título</option>
          </select>
        </label>
      </div>
    </div>

    <div v-if="loading" class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
      <div v-for="n in 6" :key="n" class="card flex gap-4 p-4">
        <div class="skeleton h-32 w-[88px] shrink-0"></div>
        <div class="flex-1 space-y-3 py-1">
          <div class="skeleton h-5 w-3/4"></div>
          <div class="skeleton h-4 w-1/2"></div>
          <div class="skeleton h-2 w-full"></div>
          <div class="skeleton h-8 w-28"></div>
        </div>
      </div>
    </div>

    <EmptyState v-else-if="errorMessage" title="Não foi possível carregar a estante." :description="errorMessage" :image="mascotReading">
      <button type="button" class="btn btn-primary btn-sm" @click="fetchShelf">Tentar novamente</button>
    </EmptyState>

    <EmptyState v-else-if="visibleBooks.length === 0" :title="emptyCopy.title" :description="emptyCopy.description" :image="mascotReading">
      <RouterLink v-if="!query.trim()" to="/explorar" class="btn btn-primary btn-sm">Explorar livros</RouterLink>
    </EmptyState>

    <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <article v-for="(book, index) in visibleBooks" :key="book.id" v-reveal="Math.min(index, 8)" class="lift card flex gap-4 p-4">
        <RouterLink :to="`/livro/${book.id}`" class="shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BookCover :src="book.cover" :title="book.title" size-class="w-[88px] h-32" rounded="rounded-xl" />
        </RouterLink>
        <div class="flex min-w-0 flex-1 flex-col justify-between">
          <div class="min-w-0">
            <div class="flex items-start justify-between gap-2">
              <RouterLink :to="`/livro/${book.id}`" class="min-w-0 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <h3 class="line-clamp-2 text-sm font-bold leading-snug text-fg hover:text-primary">{{ book.title }}</h3>
              </RouterLink>
              <span class="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold" :class="statusTone[book.status]">{{ book.status }}</span>
            </div>
            <p class="mt-0.5 truncate text-xs font-semibold text-fg-muted">{{ book.author }}</p>
          </div>

          <div class="mt-3 space-y-2">
            <template v-if="book.status === 'Lendo'">
              <div class="flex items-center justify-between text-[11px] font-bold text-gold">
                <span v-if="book.pageCount">{{ book.pagesRead }} de {{ book.pageCount }} páginas</span>
                <span v-else>{{ book.pagesRead }} páginas lidas</span>
                <span v-if="book.pageCount">{{ book.progress }}%</span>
              </div>
              <ProgressBar v-if="book.pageCount" :value="book.progress" size="sm" :label="`Progresso de ${book.title}`" :animated="false" />
            </template>
            <p v-else-if="book.status === 'Lido'" class="text-[11px] font-semibold text-fg-muted">Concluído em {{ formatDate(book.finishedAt) }}</p>
            <p v-else class="text-[11px] font-semibold text-fg-muted">Adicionado em {{ formatDate(book.createdAt) }}</p>

            <div class="flex flex-wrap gap-2">
              <RouterLink v-if="book.status !== 'Lido'" :to="`/ler/${book.id}`" class="btn btn-primary btn-sm">
                <AppIcon name="play" class="h-4 w-4" />
                {{ book.status === 'Lendo' ? 'Continuar' : 'Começar' }}
              </RouterLink>
              <RouterLink v-else :to="`/livro/${book.id}/resenha`" class="btn btn-secondary btn-sm">
                <AppIcon name="pencil" class="h-4 w-4" />
                Resenhar
              </RouterLink>
            </div>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
