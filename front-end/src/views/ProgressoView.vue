<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getApiErrorMessage } from '@/services/api'
import { usersApi, type UserStats } from '@/services/users'
import { computeProgress } from '@/services/shelf'
import PageHeader from '@/components/ui/PageHeader.vue'
import ProgressBar from '@/components/ui/ProgressBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import BookCover from '@/components/ui/BookCover.vue'
import AppIcon, { type IconName } from '@/components/ui/AppIcon.vue'
import mascotProgress from '@/assets/images/mascote-1.png'

interface Achievement {
  name: string
  description: string
  icon: IconName
  unlocked: boolean
  progressLabel: string
}

const RING_LENGTH = 251.32

const stats = ref<UserStats | null>(null)
const loading = ref(true)
const errorMessage = ref('')

const currentlyReading = computed(() => stats.value?.currentlyReading ?? null)
const readingProgress = computed(() =>
  currentlyReading.value ? computeProgress(currentlyReading.value.pagesRead, currentlyReading.value.pageCount) : 0,
)
const ringOffset = computed(() => RING_LENGTH - (RING_LENGTH * readingProgress.value) / 100)

const goal = computed(() => stats.value?.monthlyGoal ?? 0)
const readThisMonth = computed(() => stats.value?.readThisMonth ?? 0)
const goalPercent = computed(() => (goal.value > 0 ? Math.min(100, Math.round((readThisMonth.value / goal.value) * 100)) : 0))
const goalRemaining = computed(() => Math.max(0, goal.value - readThisMonth.value))

const monthStats = computed(() => [
  { label: 'Livros lidos', value: stats.value?.booksRead ?? 0 },
  { label: 'Páginas lidas', value: stats.value?.pagesRead ?? 0 },
  { label: 'Lidos este mês', value: readThisMonth.value },
  { label: 'Resenhas escritas', value: stats.value?.reviewsCount ?? 0 },
])

const chart = computed(() => {
  const months = stats.value?.readByMonth ?? []
  const max = Math.max(1, ...months.map((month) => month.count))
  return months.map((month, index) => ({
    ...month,
    height: month.count > 0 ? Math.max(12, Math.round((month.count / max) * 100)) : 4,
    current: index === months.length - 1,
  }))
})

const achievements = computed<Achievement[]>(() => {
  const data = stats.value
  if (!data) return []
  const bestMonth = Math.max(0, ...data.readByMonth.map((month) => month.count))
  const totalOnShelf = data.booksRead + data.booksReading + data.wantToRead
  const build = (name: string, description: string, icon: IconName, current: number, target: number): Achievement => ({
    name,
    description,
    icon,
    unlocked: current >= target,
    progressLabel: `${Math.min(current, target)}/${target}`,
  })
  return [
    build('Primeira página', 'Registre páginas lidas', 'book-open', data.pagesRead, 1),
    build('Primeiro livro', 'Conclua um livro', 'check-circle', data.booksRead, 1),
    build('Colecionador', 'Tenha 10 livros na estante', 'library', totalOnShelf, 10),
    build('Crítico', 'Escreva 5 resenhas', 'pencil', data.reviewsCount, 5),
    build('Maratonista', 'Leia 5 livros em um mês', 'fire', bestMonth, 5),
    build('Meta batida', 'Alcance a meta do mês', 'target', data.readThisMonth, Math.max(1, data.monthlyGoal)),
    build('Voraz', 'Leia 1.000 páginas', 'lightning', data.pagesRead, 1000),
    build('Mestre', 'Conclua 50 livros', 'trophy', data.booksRead, 50),
  ]
})

const unlockedCount = computed(() => achievements.value.filter((item) => item.unlocked).length)

const fetchStats = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const res = await usersApi.stats()
    stats.value = res.data
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar suas estatísticas.')
  } finally {
    loading.value = false
  }
}

onMounted(fetchStats)
</script>

<template>
  <div>
    <PageHeader title="Meu progresso" subtitle="Acompanhe suas estatísticas e conquistas de leitura." />

    <div v-if="loading" class="grid gap-6 md:grid-cols-2" aria-busy="true">
      <div class="card p-6"><div class="skeleton mx-auto h-44 w-44 rounded-full"></div></div>
      <div class="card p-6"><div class="skeleton h-44 w-full"></div></div>
      <div class="grid grid-cols-2 gap-4">
        <div v-for="n in 4" :key="n" class="card p-5"><div class="skeleton h-8 w-16"></div><div class="skeleton mt-2 h-3 w-24"></div></div>
      </div>
      <div class="card p-6"><div class="skeleton h-32 w-full"></div></div>
    </div>

    <EmptyState v-else-if="errorMessage" title="Não foi possível carregar o progresso." :description="errorMessage" :image="mascotProgress">
      <button type="button" class="btn btn-primary btn-sm" @click="fetchStats">Tentar novamente</button>
    </EmptyState>

    <div v-else-if="stats" class="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div class="space-y-6">
        <section class="card p-6 text-center" aria-labelledby="current-title">
          <h2 id="current-title" class="section-title mb-4">Lendo atualmente</h2>

          <div v-if="currentlyReading" class="flex flex-col items-center gap-4">
            <div class="relative flex h-44 w-44 items-center justify-center">
              <svg class="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="40" class="stroke-surface-3" stroke-width="7" fill="transparent" />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  class="stroke-accent transition-[stroke-dashoffset] duration-700 ease-smooth"
                  stroke-width="7"
                  fill="transparent"
                  :stroke-dasharray="RING_LENGTH"
                  :stroke-dashoffset="ringOffset"
                  stroke-linecap="round"
                />
              </svg>
              <div class="absolute flex flex-col items-center px-4">
                <span class="text-3xl font-bold text-accent" v-count-up="currentlyReading.pageCount ? `${readingProgress}%` : currentlyReading.pagesRead"></span>
                <span class="text-[11px] font-semibold text-fg-muted">{{ currentlyReading.pageCount ? 'concluído' : 'páginas lidas' }}</span>
              </div>
            </div>
            <RouterLink :to="`/livro/${currentlyReading.bookId}`" class="flex items-center gap-3 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <BookCover :src="currentlyReading.coverUrl" :title="currentlyReading.title" size-class="w-10 h-14" rounded="rounded-md" />
              <span class="min-w-0">
                <span class="block truncate text-sm font-bold text-fg hover:text-primary">{{ currentlyReading.title }}</span>
                <span class="block truncate text-xs font-semibold text-fg-muted">{{ currentlyReading.author }}</span>
              </span>
            </RouterLink>
            <RouterLink :to="`/ler/${currentlyReading.bookId}`" class="btn btn-primary btn-sm">
              <AppIcon name="play" class="h-4 w-4" />
              Registrar leitura
            </RouterLink>
          </div>

          <EmptyState v-else title="Nenhum livro em leitura." description="Marque um livro como “Lendo” para ver o progresso aqui." compact :dashed="false">
            <RouterLink to="/estante" class="btn btn-secondary btn-sm">Abrir estante</RouterLink>
          </EmptyState>
        </section>

        <section class="space-y-3" aria-labelledby="totals-title">
          <h2 id="totals-title" class="section-title">Seus totais</h2>
          <div class="grid grid-cols-2 gap-4">
            <div v-for="(stat, index) in monthStats" :key="stat.label" v-reveal="index" class="card p-5">
              <span class="block text-2xl font-bold text-fg" v-count-up="stat.value"></span>
              <span class="mt-1 block text-[11px] font-semibold uppercase tracking-wide text-fg-muted">{{ stat.label }}</span>
            </div>
          </div>
        </section>
      </div>

      <div class="space-y-6">
        <section class="card p-6" aria-labelledby="chart-title">
          <h2 id="chart-title" class="section-title mb-4">Livros concluídos por mês</h2>
          <div class="flex h-44 items-end justify-around gap-2 border-b border-border px-1 pt-6" role="img" :aria-label="`Livros concluídos nos últimos ${chart.length} meses`">
            <div v-for="bar in chart" :key="bar.month" class="flex h-full flex-1 flex-col items-center justify-end gap-2">
              <span class="text-[11px] font-bold" :class="bar.current ? 'text-accent' : 'text-fg-muted'">{{ bar.count }}</span>
              <div v-grow class="w-full max-w-[28px] rounded-t-md transition-[height] duration-500" :class="bar.current ? 'bg-accent' : 'bg-surface-3'" :style="{ height: bar.height + '%' }"></div>
              <span class="text-[10px] font-bold text-fg-muted">{{ bar.label }}</span>
            </div>
          </div>
        </section>

        <section class="card space-y-3 p-5" aria-labelledby="goal-title">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 id="goal-title" class="section-title">Meta do mês</h2>
              <p class="mt-1 text-sm font-bold text-fg">{{ readThisMonth }} de {{ goal }} livros</p>
            </div>
            <span class="text-sm font-bold text-gold" v-count-up="`${goalPercent}%`"></span>
          </div>
          <ProgressBar :value="goalPercent" label="Progresso da meta mensal" />
          <p class="text-xs font-medium leading-relaxed text-fg-muted">
            <span v-if="goalRemaining > 0">Faltam {{ goalRemaining }} {{ goalRemaining === 1 ? 'livro' : 'livros' }} para alcançar sua meta.</span>
            <span v-else>Meta do mês alcançada. Que tal aumentar o desafio?</span>
            <RouterLink to="/configuracoes#leitura" class="ml-1 font-bold text-primary hover:underline">Ajustar meta</RouterLink>
          </p>
        </section>

        <section class="card space-y-4 p-5" aria-labelledby="achievements-title">
          <div class="flex items-center justify-between">
            <h2 id="achievements-title" class="section-title">Conquistas</h2>
            <span class="text-xs font-semibold text-fg-muted">{{ unlockedCount }} de {{ achievements.length }}</span>
          </div>
          <ul class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <li
              v-for="(item, index) in achievements"
              :key="item.name"
              v-reveal="index"
              class="flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center"
              :class="item.unlocked ? 'border-accent/40 bg-accent/10' : 'border-border bg-surface-2 opacity-70'"
              :title="item.description"
            >
              <span class="flex h-9 w-9 items-center justify-center rounded-full" :class="item.unlocked ? 'bg-accent text-accent-fg' : 'bg-surface-3 text-fg-muted'">
                <AppIcon :name="item.unlocked ? item.icon : 'lock'" class="h-4 w-4" />
              </span>
              <span class="text-[11px] font-bold leading-tight text-fg">{{ item.name }}</span>
              <span class="text-[10px] font-semibold text-fg-muted">{{ item.unlocked ? 'Desbloqueada' : item.progressLabel }}</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>
