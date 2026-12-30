<script setup lang="ts">
import { onMounted } from 'vue'
import { offlineBooks, refreshOfflineBooks, removeOfflineBook, removeOfflineConfirmation } from '@/services/offlineLibrary'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import BookCover from '@/components/ui/BookCover.vue'
import AppIcon from '@/components/ui/AppIcon.vue'

const toast = useToast()
const { confirm } = useConfirm()

const remove = async (bookId: string, title: string) => {
  if (!(await confirm(removeOfflineConfirmation(title)))) return
  try {
    await removeOfflineBook(bookId)
    toast.info('Livro removido deste aparelho.')
  } catch {
    toast.error('Não foi possível remover o livro deste aparelho.')
  }
}

onMounted(refreshOfflineBooks)
</script>

<template>
  <section v-if="offlineBooks.length" class="mb-8" aria-labelledby="offline-shelf-title">
    <div class="mb-3 flex items-center gap-2">
      <AppIcon name="download" class="h-4 w-4 text-primary" />
      <h2 id="offline-shelf-title" class="section-title">Baixados para ler offline</h2>
    </div>
    <ul class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="entry in offlineBooks" :key="entry.bookId" class="card flex items-center gap-3 p-3">
        <BookCover :src="entry.book.cover" :title="entry.book.title" size-class="w-12 h-[72px]" rounded="rounded-lg" />
        <div class="min-w-0 flex-1">
          <p class="line-clamp-2 text-sm font-bold leading-snug text-fg">{{ entry.book.title }}</p>
          <p class="truncate text-xs font-semibold text-fg-muted">{{ entry.book.author }}</p>
          <p class="mt-0.5 text-[11px] font-semibold text-fg-muted">{{ entry.text.pageCount }} páginas neste aparelho</p>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <RouterLink :to="`/ler/${entry.bookId}`" class="btn btn-primary btn-sm min-h-[44px] sm:min-h-[36px]">Ler</RouterLink>
          <button type="button" class="icon-btn" :aria-label="`Remover ${entry.book.title} deste aparelho`" @click="remove(entry.bookId, entry.book.title)">
            <AppIcon name="trash" class="h-4 w-4" />
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>
