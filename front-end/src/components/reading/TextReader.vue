<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useFocusMode } from '../../composables/useFocusMode'
import { usePageTranslation } from '../../composables/usePageTranslation'
import AppIcon from '../ui/AppIcon.vue'
import ProgressBar from '../ui/ProgressBar.vue'

defineOptions({ name: 'TextReader' })

const props = defineProps<{
  pages: string[]
  page: number
  title: string
}>()

const emit = defineEmits<{
  'update:page': [page: number]
  finished: []
  'update:focus': [active: boolean]
  'update:translatedTitle': [title: string | null]
}>()

const SURFACE_KEY = 'readex-reader-surface'
const TAP_ZONE_RATIO = 0.28
const EDGE_REVEAL_ZONE_PX = 96
const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT']
type Surface = 'paper' | 'sepia'

interface Segment {
  text: string
  emphasis: boolean
}

const EMPHASIS_PATTERN = /_([^_\n]{1,300})_/g

const readSurface = (): Surface => {
  try {
    return localStorage.getItem(SURFACE_KEY) === 'sepia' ? 'sepia' : 'paper'
  } catch {
    return 'paper'
  }
}

function parseEmphasis(paragraph: string): Segment[] {
  const segments: Segment[] = []
  let last = 0
  for (const match of paragraph.matchAll(EMPHASIS_PATTERN)) {
    const index = match.index ?? 0
    if (index > last) segments.push({ text: paragraph.slice(last, index), emphasis: false })
    segments.push({ text: match[1] ?? '', emphasis: true })
    last = index + match[0].length
  }
  if (last < paragraph.length) segments.push({ text: paragraph.slice(last), emphasis: false })
  return segments.length ? segments : [{ text: paragraph, emphasis: false }]
}

const surface = ref<Surface>(readSurface())
const articleRef = ref<HTMLElement | null>(null)
const focus = useFocusMode()

const pageCount = computed(() => props.pages.length)
const current = computed(() => Math.min(Math.max(props.page, 1), Math.max(pageCount.value, 1)))
const translation = usePageTranslation(
  () => props.pages,
  () => current.value,
  () => props.title,
)
const pageText = computed(() => translation.translatedText.value ?? props.pages[current.value - 1] ?? '')
const textLanguage = computed(() => {
  if (translation.translatedText.value) return 'pt-BR'
  return translation.isEnglish.value ? 'en' : undefined
})
const translationNotice = computed(() => {
  if (!translation.waiting.value) return translation.disclaimer.value
  if (translation.status.value === 'preparing') return `Preparando o tradutor: ${translation.downloadPercent.value}%. Você pode voltar ao original a qualquer momento.`
  return 'Traduzindo a página...'
})
const paragraphs = computed(() =>
  pageText.value
    .split(/\n\n+/)
    .filter(Boolean)
    .map(parseEmphasis),
)
const percent = computed(() => (pageCount.value ? Math.round((current.value / pageCount.value) * 100) : 0))
const isLast = computed(() => current.value >= pageCount.value)
const controlsHidden = computed(() => focus.active.value && !focus.controlsVisible.value)
const progressScale = computed(() => `scaleX(${percent.value / 100})`)

const goTo = (page: number) => {
  const next = Math.min(Math.max(page, 1), pageCount.value)
  if (next === current.value) return
  emit('update:page', next)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const next = () => {
  if (isLast.value) {
    emit('finished')
    return
  }
  goTo(current.value + 1)
}

const previous = () => goTo(current.value - 1)

const turnForward = () => goTo(current.value + 1)

const PAGE_TURN_KEYS: Record<string, () => void> = {
  ArrowRight: turnForward,
  PageDown: turnForward,
  ArrowLeft: previous,
  PageUp: previous,
}

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && TYPING_TAGS.includes(target.tagName)

const onKeydown = (event: KeyboardEvent) => {
  if (isTyping(event.target)) return
  const turnPage = PAGE_TURN_KEYS[event.key]
  if (turnPage) {
    event.preventDefault()
    turnPage()
    return
  }
  if (!focus.active.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    focus.exit()
    return
  }
  focus.revealControls()
}

const onArticleClick = (event: MouseEvent) => {
  if (!focus.active.value || !articleRef.value) return
  if (window.getSelection()?.toString()) return
  const bounds = articleRef.value.getBoundingClientRect()
  const ratio = (event.clientX - bounds.left) / bounds.width
  if (ratio < TAP_ZONE_RATIO) previous()
  else if (ratio > 1 - TAP_ZONE_RATIO) next()
  else focus.revealControls()
}

const isNearScreenEdge = (y: number) => y <= EDGE_REVEAL_ZONE_PX || y >= window.innerHeight - EDGE_REVEAL_ZONE_PX

const onPointerMove = (event: MouseEvent) => {
  if (focus.active.value && isNearScreenEdge(event.clientY)) focus.revealControls()
}

const releaseControls = () => {
  if (focus.active.value) focus.revealControls()
}

watch(surface, (value) => {
  try {
    localStorage.setItem(SURFACE_KEY, value)
  } catch {
    return
  }
})

watch(focus.active, (value) => emit('update:focus', value))

watch(translation.translatedTitle, (value) => emit('update:translatedTitle', value))

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('mousemove', onPointerMove, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('mousemove', onPointerMove)
})
</script>

<template>
  <section class="space-y-4" :class="focus.active.value ? 'reader-focus' : ''" aria-label="Leitor">
    <div v-if="!focus.active.value" class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 text-xs font-bold text-fg-muted">
        <AppIcon name="book-open" class="h-4 w-4 text-primary" />
        <span>Página {{ current }} de {{ pageCount }}</span>
        <span aria-hidden="true">·</span>
        <span>{{ percent }}%</span>
      </div>
      <div class="flex items-center gap-2">
        <div class="inline-flex rounded-xl border border-border bg-surface-2 p-1" role="radiogroup" aria-label="Cor da página">
          <button
            type="button"
            role="radio"
            :aria-checked="surface === 'paper'"
            class="min-h-[44px] rounded-lg px-3 text-xs font-semibold transition sm:min-h-[36px]"
            :class="surface === 'paper' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'"
            @click="surface = 'paper'"
          >
            Papel
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="surface === 'sepia'"
            class="min-h-[44px] rounded-lg px-3 text-xs font-semibold transition sm:min-h-[36px]"
            :class="surface === 'sepia' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'"
            @click="surface = 'sepia'"
          >
            Sépia
          </button>
        </div>
        <button
          v-if="translation.available.value"
          type="button"
          class="btn btn-secondary btn-sm min-h-[44px] sm:min-h-[36px]"
          :aria-pressed="translation.active.value"
          @click="translation.toggle()"
        >
          <AppIcon name="language" class="h-4 w-4" />
          {{ translation.active.value ? 'Ver original' : 'Traduzir' }}
        </button>
        <button type="button" class="btn btn-secondary btn-sm min-h-[44px] sm:min-h-[36px]" aria-label="Entrar no modo foco em tela cheia" title="Modo foco" @click="focus.enter()">
          <AppIcon name="expand" class="h-4 w-4" />
          <span class="hidden sm:inline">Modo foco</span>
        </button>
      </div>
    </div>

    <ProgressBar v-if="!focus.active.value" :value="percent" size="sm" label="Progresso da leitura no app" :animated="false" />

    <p v-if="translation.active.value && !focus.active.value" class="flex items-center gap-2 text-[11px] font-semibold text-fg-muted" role="status">
      <AppIcon name="language" class="h-4 w-4 shrink-0 text-primary" />
      {{ translationNotice }}
    </p>

    <article
      ref="articleRef"
      class="rounded-3xl border px-6 py-8 md:px-12 md:py-12"
      :class="[
        surface === 'sepia' ? 'reader-sepia' : 'bg-surface',
        focus.active.value ? 'cursor-pointer select-text border-transparent' : 'border-border shadow-card',
        translation.waiting.value ? 'opacity-60' : '',
      ]"
      :aria-busy="translation.waiting.value"
      :lang="textLanguage"
      @click="onArticleClick"
    >
      <p class="sr-only" role="status" aria-live="polite">Página {{ current }} de {{ pageCount }}</p>
      <p v-for="(paragraph, index) in paragraphs" :key="`${current}-${index}`" class="reader-paragraph">
        <template v-for="(segment, segmentIndex) in paragraph" :key="segmentIndex">
          <em v-if="segment.emphasis">{{ segment.text }}</em>
          <template v-else>{{ segment.text }}</template>
        </template>
      </p>
    </article>

    <Transition name="fade">
      <button
        v-if="focus.active.value && focus.controlsVisible.value"
        type="button"
        class="fixed right-4 top-4 z-40 flex min-h-[44px] items-center gap-2 rounded-full border border-border/40 bg-surface/60 px-4 text-xs font-bold text-fg backdrop-blur-xl transition-colors hover:bg-surface/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Sair do modo foco"
        @click="focus.exit()"
      >
        <AppIcon name="compress" class="h-4 w-4" />
        Sair do modo foco
      </button>
    </Transition>

    <div
      v-if="focus.active.value"
      class="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-0.5 bg-fg/5 transition-opacity duration-300"
      :class="controlsHidden ? 'opacity-100' : 'opacity-0'"
      aria-hidden="true"
    >
      <div class="h-full origin-left bg-primary/60 transition-transform duration-300 ease-smooth" :style="{ transform: progressScale }"></div>
    </div>

    <div
      class="safe-bottom fixed inset-x-0 bottom-0 z-30 transition-[transform,opacity] duration-300 ease-smooth"
      :class="[
        focus.active.value ? 'pointer-events-none px-3' : 'border-t border-border/60 bg-surface/80 backdrop-blur-xl',
        controlsHidden ? 'translate-y-full opacity-0' : 'translate-y-0 opacity-100',
      ]"
    >
      <div
        class="mx-auto w-full"
        :class="[
          focus.active.value
            ? 'mb-3 max-w-2xl rounded-2xl border border-border/40 bg-surface/70 px-4 py-2.5 shadow-card backdrop-blur-xl'
            : 'max-w-4xl px-4 py-3 md:px-8',
          controlsHidden ? 'pointer-events-none' : 'pointer-events-auto',
        ]"
        @mouseenter="focus.keepControls()"
        @mouseleave="releaseControls"
        @focusin="focus.keepControls()"
        @focusout="releaseControls"
      >
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            :disabled="current <= 1"
            class="btn btn-secondary btn-sm min-h-[44px] flex-1 sm:min-h-[36px] sm:flex-none"
            aria-label="Página anterior"
            @click="previous"
          >
            <AppIcon name="chevron-left" class="h-4 w-4" />
            <span>Anterior</span>
          </button>
          <label class="order-first flex basis-full items-center gap-3 sm:order-none sm:flex-1 sm:basis-0">
            <span class="sr-only">Ir para a página</span>
            <input
              :value="current"
              type="range"
              min="1"
              :max="pageCount"
              class="h-2 flex-1 cursor-pointer accent-accent"
              @change="goTo(Number(($event.target as HTMLInputElement).value))"
            />
          </label>
          <span v-if="focus.active.value" class="hidden shrink-0 text-xs font-bold text-fg-muted sm:inline">{{ current }} / {{ pageCount }}</span>
          <button
            type="button"
            class="btn btn-sm min-h-[44px] flex-1 sm:min-h-[36px] sm:flex-none"
            :class="isLast ? 'btn-accent' : 'btn-primary'"
            :aria-label="isLast ? 'Concluir leitura' : 'Próxima página'"
            @click="next"
          >
            <span>{{ isLast ? 'Concluir' : 'Próxima' }}</span>
            <AppIcon :name="isLast ? 'check' : 'chevron-right'" class="h-4 w-4" />
          </button>
        </div>
        <p class="mt-2 hidden text-center text-[11px] font-medium text-fg-muted sm:block">
          {{ focus.active.value ? 'Laterais da página viram a folha, o centro mostra os controles e Esc sai do modo foco.' : 'Setas do teclado mudam de página. O progresso é salvo sozinho.' }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.reader-paragraph {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1.125rem;
  line-height: 1.85;
  text-align: justify;
  hyphens: auto;
  color: rgb(var(--c-fg));
}
.reader-paragraph + .reader-paragraph {
  margin-top: 1.1em;
}
.reader-focus .reader-paragraph {
  font-size: 1.2rem;
  line-height: 1.9;
}
.reader-sepia {
  background-color: #f4ecd8;
  border-color: #e3d5b8;
}
.reader-sepia .reader-paragraph {
  color: #3f2f20;
}
:global(.dark) .reader-sepia {
  background-color: #2a2418;
  border-color: #3b3324;
}
:global(.dark) .reader-sepia .reader-paragraph {
  color: #e9dcc3;
}
</style>
