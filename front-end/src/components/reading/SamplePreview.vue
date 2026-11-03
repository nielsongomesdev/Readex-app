<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { mountGoogleBooksPreview } from '../../lib/googleBooksViewer'
import AppIcon from '../ui/AppIcon.vue'
import LoadingState from '../ui/LoadingState.vue'

defineOptions({ name: 'SamplePreview' })

const props = defineProps<{ identifiers: string[]; webUrl: string }>()

const VIEWER_TIMEOUT_MS = 20000

const viewerRef = ref<HTMLElement | null>(null)
const loading = ref(true)
const errorMessage = ref('')

const withTimeout = <T,>(promise: Promise<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('A amostra demorou demais para abrir. Você pode vê-la direto no Google Books.')), VIEWER_TIMEOUT_MS)
    promise.then(resolve, reject).finally(() => window.clearTimeout(timer))
  })

onMounted(async () => {
  if (!viewerRef.value) return
  try {
    if (props.identifiers.length === 0) throw new Error('Este livro não tem um ISBN conhecido para localizar a amostra.')
    await withTimeout(mountGoogleBooksPreview(viewerRef.value, props.identifiers))
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Não foi possível abrir a amostra.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="card overflow-hidden" aria-labelledby="sample-title">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
      <div>
        <h2 id="sample-title" class="section-title">Amostra oficial</h2>
        <p class="mt-1 text-xs font-medium text-fg-muted">Páginas liberadas pela editora no Google Books.</p>
      </div>
      <a :href="webUrl" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">
        Abrir no Google Books
        <AppIcon name="external-link" class="h-4 w-4" />
      </a>
    </div>
    <div class="relative bg-surface-2">
      <LoadingState v-if="loading" label="Carregando amostra..." />
      <div v-if="errorMessage" class="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <AppIcon name="info" class="h-8 w-8 text-primary" />
        <p class="max-w-md text-sm font-medium text-fg-muted">{{ errorMessage }}</p>
        <a :href="webUrl" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Ver no Google Books</a>
      </div>
      <div ref="viewerRef" class="w-full" :class="errorMessage ? 'hidden' : 'h-[70dvh] min-h-[420px]'"></div>
    </div>
  </section>
</template>
