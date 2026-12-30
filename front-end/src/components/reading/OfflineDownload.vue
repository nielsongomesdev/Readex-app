<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { downloadBook, findOfflineBook, removeOfflineBook, removeOfflineConfirmation } from '@/services/offlineLibrary'
import type { BookSummary } from '@/services/books'
import type { ReadingAvailability, ReadingText } from '@/services/reading'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'
import AppIcon from '@/components/ui/AppIcon.vue'

const props = defineProps<{
  book: BookSummary
  text: ReadingText
  availability: ReadingAvailability
}>()

const toast = useToast()
const { confirm } = useConfirm()
const downloaded = ref(false)
const busy = ref(false)

const download = async () => {
  await downloadBook({ book: props.book, text: props.text, availability: props.availability })
  downloaded.value = true
  toast.success('Livro baixado. Ele abre neste aparelho mesmo sem internet.')
}

const remove = async () => {
  const accepted = await confirm(removeOfflineConfirmation(props.book.title))
  if (!accepted) return
  await removeOfflineBook(props.book.id)
  downloaded.value = false
  toast.info('Livro removido deste aparelho.')
}

const run = async (action: () => Promise<void>) => {
  if (busy.value) return
  busy.value = true
  try {
    await action()
  } catch {
    toast.error('Não foi possível usar o armazenamento deste aparelho.')
  } finally {
    busy.value = false
  }
}

onMounted(async () => {
  downloaded.value = Boolean(await findOfflineBook(props.book.id))
})
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2" role="group" aria-label="Leitura offline">
    <template v-if="downloaded">
      <p class="flex items-center gap-2 text-xs font-bold text-success" role="status">
        <AppIcon name="check-circle" class="h-4 w-4 shrink-0" />
        Disponível offline
      </p>
      <button type="button" class="btn btn-secondary btn-sm min-h-[44px] sm:min-h-[36px]" aria-label="Remover do aparelho" :disabled="busy" @click="run(remove)">
        <AppIcon name="trash" class="h-4 w-4" />
        Remover
      </button>
    </template>
    <template v-else>
      <p class="hidden text-xs leading-relaxed text-fg-muted sm:block">Leia sem internet: o texto fica guardado neste aparelho.</p>
      <button type="button" class="btn btn-secondary btn-sm min-h-[44px] w-full sm:min-h-[36px] sm:w-auto" :disabled="busy" @click="run(download)">
        <AppIcon name="download" class="h-4 w-4" />
        Baixar para ler offline
      </button>
    </template>
  </div>
</template>
