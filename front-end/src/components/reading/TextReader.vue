<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useFocusMode } from '../../composables/useFocusMode'
import AppIcon from '../ui/AppIcon.vue'
import ProgressBar from '../ui/ProgressBar.vue'

defineOptions({ name: 'TextReader' })

const props = defineProps<{
  pages: string[]
  page: number
  title: string
}>()

const emit = defineEmits<{ 'update:page': [page: number]; finished: []; 'update:focus': [active: boolean] }>()

const SURFACE_KEY = 'readex-reader-surface'
const TAP_ZONE_RATIO = 0.28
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
const paragraphs = computed(() =>
  (props.pages[current.value - 1] ?? '')
    .split(/\n\n+/)
    .filter(Boolean)
    .map(parseEmphasis),
)
const percent = computed(() => (pageCount.value ? Math.round((current.value / pageCount.value) * 100) : 0))
const isLast = computed(() => current.value >= pageCount.value)
const controlsHidden = computed(() => focus.active.value && !focus.controlsVisible.value)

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

const onKeydown = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
  if (event.key === 'ArrowRight' || event.key === 'PageDown') {
    event.preventDefault()
    next()
  } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
    event.preventDefault()
    previous()
  } else if (event.key === 'Escape' && focus.active.value) {
    event.preventDefault()
    event.stopImmediatePropagation()
    focus.exit()
  }
  if (focus.active.value) focus.revealControls()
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

const onPointerActivity = () => {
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

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('mousemove', onPointerActivity, { passive: true })
  window.addEventListener('touchstart', onPointerActivity, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('mousemove', onPointerActivity)
  window.removeEventListener('touchstart', onPointerActivity)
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
            class="min-h-[36px] rounded-lg px-3 text-xs font-semibold transition"
            :class="surface === 'paper' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'"
            @click="surface = 'paper'"
          >
            Papel
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="surface === 'sepia'"
            class="min-h-[36px] rounded-lg px-3 text-xs font-semibold transition"
            :class="surface === 'sepia' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'"
            @click="surface = 'sepia'"
          >
            Sépia
          </button>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" aria-label="Entrar no modo foco em tela cheia" title="Modo foco" @click="focus.enter()">
          <AppIcon name="expand" class="h-4 w-4" />
          <span class="hidden sm:inline">Modo foco</span>
        </button>
      </div>
    </div>

    <ProgressBar v-if="!focus.active.value" :value="percent" size="sm" label="Progresso da leitura no app" :animated="false" />

    <article
      ref="articleRef"
      class="rounded-3xl border border-border px-6 py-8 shadow-card md:px-12 md:py-12"
      :class="[surface === 'sepia' ? 'reader-sepia' : 'bg-surface', focus.active.value ? 'cursor-pointer select-text' : '']"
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
        class="fixed right-4 top-4 z-40 flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-surface/95 px-4 text-xs font-bold text-fg shadow-card backdrop-blur-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Sair do modo foco"
        @click="focus.exit()"
      >
        <AppIcon name="compress" class="h-4 w-4" />
        Sair do modo foco
      </button>
    </Transition>

    <div
      class="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-md transition-all duration-300 ease-smooth"
      :class="controlsHidden ? 'pointer-events-none translate-y-full opacity-0' : 'translate-y-0 opacity-100'"
      @mouseenter="focus.keepControls()"
      @mouseleave="onPointerActivity"
    >
      <div class="mx-auto w-full max-w-4xl px-4 py-3 md:px-8">
        <div class="flex items-center gap-3">
          <button type="button" :disabled="current <= 1" class="btn btn-secondary btn-sm" aria-label="Página anterior" @click="previous">
            <AppIcon name="chevron-left" class="h-4 w-4" />
            <span class="hidden sm:inline">Anterior</span>
          </button>
          <label class="flex flex-1 items-center gap-3">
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
          <button type="button" class="btn btn-sm" :class="isLast ? 'btn-accent' : 'btn-primary'" :aria-label="isLast ? 'Concluir leitura' : 'Próxima página'" @click="next">
            <span class="hidden sm:inline">{{ isLast ? 'Concluir' : 'Próxima' }}</span>
            <AppIcon :name="isLast ? 'check' : 'chevron-right'" class="h-4 w-4" />
          </button>
        </div>
        <p class="mt-2 hidden text-center text-[11px] font-medium text-fg-muted sm:block">
          {{ focus.active.value ? 'Toque nas laterais da página para virar. Esc sai do modo foco.' : 'Setas do teclado mudam de página. O progresso é salvo sozinho.' }}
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
