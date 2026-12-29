<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { SAMPLE_VIEWER_SANDBOX, readViewerStatus, sampleViewerUrl, type SampleViewerStatus } from '../../lib/sampleViewer'
import AppIcon from '../ui/AppIcon.vue'
import LoadingState from '../ui/LoadingState.vue'

defineOptions({ name: 'SamplePreview' })

const props = defineProps<{ identifiers: string[]; webUrl: string }>()

const VIEWER_TIMEOUT_MS = 20000
const NO_IDENTIFIER_MESSAGE = 'Este livro não tem um ISBN conhecido para localizar a amostra.'
const TIMEOUT_MESSAGE = 'A amostra demorou demais para abrir. Você pode vê-la direto no Google Books.'
const FAILURE_MESSAGES: Record<Exclude<SampleViewerStatus, 'ready'>, string> = {
  'not-found': 'Este livro não tem amostra liberada pela editora.',
  unavailable: 'Não foi possível carregar o visualizador do Google Books. Verifique sua conexão.',
}

const hasIdentifiers = props.identifiers.length > 0
const frameRef = ref<HTMLIFrameElement | null>(null)
const loading = ref(hasIdentifiers)
const errorMessage = ref(hasIdentifiers ? '' : NO_IDENTIFIER_MESSAGE)
const viewerUrl = computed(() => sampleViewerUrl(props.identifiers))
let timeoutId = 0

const settle = (message = '') => {
  window.clearTimeout(timeoutId)
  loading.value = false
  errorMessage.value = message
}

const onViewerMessage = (event: MessageEvent) => {
  if (event.source !== frameRef.value?.contentWindow) return
  const status = readViewerStatus(event.data)
  if (!status) return
  settle(status === 'ready' ? '' : FAILURE_MESSAGES[status])
}

onMounted(() => {
  if (!hasIdentifiers) return
  window.addEventListener('message', onViewerMessage)
  timeoutId = window.setTimeout(() => settle(TIMEOUT_MESSAGE), VIEWER_TIMEOUT_MS)
})

onBeforeUnmount(() => {
  window.removeEventListener('message', onViewerMessage)
  window.clearTimeout(timeoutId)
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
      <iframe
        v-if="hasIdentifiers"
        ref="frameRef"
        :src="viewerUrl"
        :sandbox="SAMPLE_VIEWER_SANDBOX"
        title="Amostra do livro no Google Books"
        class="block w-full border-0 bg-white"
        :class="errorMessage ? 'hidden' : 'h-[70dvh] min-h-[420px]'"
      ></iframe>
    </div>
  </section>
</template>
