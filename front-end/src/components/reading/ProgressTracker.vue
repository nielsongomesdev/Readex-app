<script setup lang="ts">
import { computed } from 'vue'
import { useReadingTimer } from '../../composables/useReadingTimer'
import AppIcon from '../ui/AppIcon.vue'

defineOptions({ name: 'ProgressTracker' })

const props = defineProps<{
  currentPage: number
  pageCount: number | null
  saving: boolean
  isDirty: boolean
  lastSavedAt: Date | null
}>()

const emit = defineEmits<{ 'update:currentPage': [page: number]; save: []; finish: [] }>()

const timer = useReadingTimer()
timer.startPage.value = props.currentPage

const pagesThisSession = computed(() => Math.max(0, props.currentPage - timer.startPage.value))

const MAX_PAGES_WITHOUT_TOTAL = 100000

const clampPage = (value: number) => {
  const max = props.pageCount ?? MAX_PAGES_WITHOUT_TOTAL
  return Math.min(max, Math.max(0, Math.round(value)))
}

const changePage = (delta: number) => emit('update:currentPage', clampPage(props.currentPage + delta))
const setPage = (value: number) => emit('update:currentPage', clampPage(value))

const onPageTyped = (event: Event) => {
  const field = event.target as HTMLInputElement
  const typed = field.value.trim() === '' ? Number.NaN : Number(field.value)
  const page = Number.isFinite(typed) ? clampPage(typed) : props.currentPage
  field.value = String(page)
  emit('update:currentPage', page)
}

const formatClock = (date: Date | null) => (date ? date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '')
</script>

<template>
  <div class="space-y-6">
    <section class="card space-y-5 p-5 md:p-6" aria-labelledby="page-title">
      <div class="flex items-center justify-between">
        <h2 id="page-title" class="section-title">Em que página você está?</h2>
        <span v-if="saving" class="text-[11px] font-semibold text-fg-muted" role="status">Salvando...</span>
        <span v-else-if="lastSavedAt" class="text-[11px] font-semibold text-fg-muted" role="status">Salvo às {{ formatClock(lastSavedAt) }}</span>
        <span v-else-if="isDirty" class="text-[11px] font-semibold text-warning" role="status">Não salvo</span>
      </div>

      <div class="flex items-center justify-center gap-3">
        <button type="button" class="icon-btn border border-border" aria-label="Voltar 10 páginas" @click="changePage(-10)"><span class="text-xs font-bold">-10</span></button>
        <button type="button" class="icon-btn border border-border" aria-label="Voltar uma página" @click="changePage(-1)"><AppIcon name="minus" /></button>
        <label class="flex flex-col items-center">
          <span class="sr-only">Página atual</span>
          <input
            :value="currentPage"
            type="number"
            min="0"
            :max="pageCount ?? MAX_PAGES_WITHOUT_TOTAL"
            inputmode="numeric"
            class="input w-28 py-3 text-center text-3xl font-bold"
            @change="onPageTyped"
          />
        </label>
        <button type="button" class="icon-btn border border-border" aria-label="Avançar uma página" @click="changePage(1)"><AppIcon name="plus" /></button>
        <button type="button" class="icon-btn border border-border" aria-label="Avançar 10 páginas" @click="changePage(10)"><span class="text-xs font-bold">+10</span></button>
      </div>

      <input
        v-if="pageCount"
        :value="currentPage"
        type="range"
        min="0"
        :max="pageCount"
        class="h-2 w-full cursor-pointer accent-accent"
        aria-label="Arraste para ajustar a página atual"
        @input="setPage(Number(($event.target as HTMLInputElement).value))"
      />

      <p class="text-center text-[11px] font-medium text-fg-muted">O progresso é salvo automaticamente. Para marcar como lido, use “Concluir livro”.</p>

      <div class="flex flex-wrap justify-center gap-2">
        <button type="button" :disabled="saving || !isDirty" class="btn btn-primary btn-sm" @click="emit('save')">
          <AppIcon name="check" class="h-4 w-4" />
          Salvar agora
        </button>
        <button type="button" :disabled="saving" class="btn btn-secondary btn-sm" @click="emit('finish')">
          <AppIcon name="check-circle" class="h-4 w-4" />
          Concluir livro
        </button>
      </div>
    </section>

    <section class="card space-y-4 p-5 md:p-6" aria-labelledby="timer-title">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 id="timer-title" class="section-title">Cronômetro da sessão</h2>
          <p class="mt-1 text-xs font-medium text-fg-muted">Só para esta sessão. Ele não fica salvo na sua conta.</p>
        </div>
        <span class="font-mono text-3xl font-bold tabular-nums text-fg">{{ timer.formatted.value }}</span>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button v-if="!timer.running.value" type="button" class="btn btn-accent btn-sm" @click="timer.start()">
          <AppIcon name="play" class="h-4 w-4" />
          {{ timer.elapsedSeconds.value > 0 ? 'Retomar' : 'Iniciar' }}
        </button>
        <button v-else type="button" class="btn btn-secondary btn-sm" @click="timer.pause()">
          <AppIcon name="pause" class="h-4 w-4" />
          Pausar
        </button>
        <button type="button" :disabled="timer.elapsedSeconds.value === 0" class="btn btn-ghost btn-sm" @click="timer.reset(currentPage)">Zerar</button>
        <span class="ml-auto text-xs font-semibold text-fg-muted">{{ pagesThisSession }} {{ pagesThisSession === 1 ? 'página' : 'páginas' }} nesta sessão</span>
      </div>
    </section>
  </div>
</template>
