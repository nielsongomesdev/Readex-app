<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { readingApi, type FamousClassic } from '@/services/reading'
import BookCover from '@/components/ui/BookCover.vue'

const ENGLISH = 'en'
const SKELETON_CARDS = 6

const classics = ref<FamousClassic[]>([])
const loading = ref(true)

const load = async () => {
  try {
    const res = await readingApi.famous()
    classics.value = res.data.items
  } catch {
    classics.value = []
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section v-if="loading || classics.length" class="space-y-4" aria-labelledby="famous-classics-title">
    <div>
      <h2 id="famous-classics-title" class="text-base font-bold text-fg">Clássicos famosos</h2>
      <p class="text-xs font-medium text-fg-muted">Obras conhecidas em domínio público, com o texto completo para ler aqui.</p>
    </div>

    <div v-if="loading" class="-mx-4 flex gap-3 overflow-hidden px-4 md:mx-0 md:px-0" aria-busy="true">
      <div v-for="n in SKELETON_CARDS" :key="n" class="w-28 shrink-0 space-y-2 sm:w-32">
        <div class="skeleton aspect-[2/3] w-full"></div>
        <div class="skeleton h-3 w-3/4"></div>
      </div>
    </div>

    <ul v-else class="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:scroll-px-0 md:px-0">
      <li v-for="classic in classics" :key="classic.id" class="w-28 shrink-0 snap-start sm:w-32">
        <RouterLink :to="`/livro/${classic.id}`" class="group flex min-w-0 flex-col rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BookCover :src="classic.coverUrl" :title="classic.title" size-class="w-full aspect-[2/3] h-auto" rounded="rounded-xl" />
          <span class="mt-2 line-clamp-2 text-xs font-bold leading-snug text-fg transition group-hover:text-primary">{{ classic.title }}</span>
          <span class="truncate text-[11px] font-semibold text-fg-muted">{{ classic.author }}</span>
          <span v-if="classic.language === ENGLISH" class="mt-1 self-start rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-fg-muted">Em inglês</span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>
