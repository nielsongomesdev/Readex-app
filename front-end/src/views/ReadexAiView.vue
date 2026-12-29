<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAiStatus } from '@/services/ai'
import { useAssistant, MESSAGE_MAX_LENGTH, STARTER_PROMPTS } from '@/composables/useAssistant'
import { useReadingProfile } from '@/composables/useReadingProfile'
import { useRecommendations } from '@/composables/useRecommendations'
import { useConfirm } from '@/composables/useConfirm'
import { firstName } from '@/store/userStore'
import PageHeader from '@/components/ui/PageHeader.vue'
import BookCover from '@/components/ui/BookCover.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import RichText from '@/components/ui/RichText.vue'
import AiBadge from '@/components/ui/AiBadge.vue'
import MascotImage from '@/components/ui/MascotImage.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotAi from '@/assets/images/mascote-6.png'
import mascotReading from '@/assets/images/mascote-3.png'

type AiTab = 'assistente' | 'perfil' | 'recomendacoes'

const route = useRoute()
const router = useRouter()
const { status: aiStatus, failed: aiStatusFailed } = useAiStatus()
const { confirm: confirmDialog } = useConfirm()

const assistant = useAssistant()
const readingProfile = useReadingProfile()
const recommendations = useRecommendations()

const tabs: { id: AiTab; name: string; icon: 'chat' | 'user' | 'sparkles' }[] = [
  { id: 'assistente', name: 'Assistente', icon: 'chat' },
  { id: 'perfil', name: 'Perfil literário', icon: 'user' },
  { id: 'recomendacoes', name: 'Recomendações', icon: 'sparkles' },
]

const initialTab = (): AiTab => {
  const requested = route.query.tab
  return requested === 'perfil' || requested === 'recomendacoes' ? requested : 'assistente'
}

const activeTab = ref<AiTab>(initialTab())
const draft = ref('')
const messagesContainer = ref<HTMLElement | null>(null)
const composer = ref<HTMLTextAreaElement | null>(null)

const aiEnabled = computed(() => Boolean(aiStatus.value?.enabled))
const hasFeature = (feature: 'assistant' | 'profile' | 'recommendations') => Boolean(aiStatus.value?.features.includes(feature))

const scrollToEnd = async () => {
  await nextTick()
  const container = messagesContainer.value
  if (container) container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
}

const submitMessage = async (text = draft.value) => {
  const sent = await assistant.send(text)
  if (sent) draft.value = ''
  scrollToEnd()
}

const onComposerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    submitMessage()
  }
}

const clearConversation = async () => {
  const confirmed = await confirmDialog({
    title: 'Apagar a conversa?',
    message: 'O histórico com o assistente será excluído permanentemente da sua conta.',
    confirmLabel: 'Apagar',
    cancelLabel: 'Manter',
    tone: 'danger',
    image: mascotAi,
  })
  if (confirmed) await assistant.clear()
}

const selectTab = (tab: AiTab) => {
  activeTab.value = tab
  router.replace({ query: tab === 'assistente' ? {} : { tab } })
}

const formatTime = (value: string) => new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const formatDate = (value: string | null) => (value ? new Date(value).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')

watch(activeTab, (tab) => {
  if (tab === 'perfil' && !readingProfile.loaded.value && hasFeature('profile')) readingProfile.load()
  if (tab === 'recomendacoes' && !recommendations.loaded.value && hasFeature('recommendations')) recommendations.load()
  if (tab === 'assistente') scrollToEnd()
})

const loadSections = async () => {
  await useAiStatus().ready
  if (!aiEnabled.value) return
  if (hasFeature('assistant')) {
    await assistant.loadHistory()
    scrollToEnd()
  }
  if (activeTab.value === 'perfil' && hasFeature('profile')) readingProfile.load()
  if (activeTab.value === 'recomendacoes' && hasFeature('recommendations')) recommendations.load()
}

onMounted(loadSections)
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Readex AI" subtitle="Inteligência artificial a serviço da sua leitura, usando apenas a sua estante e as suas resenhas." compact>
      <template #actions>
        <MascotImage :src="mascotAi" size-class="h-14 w-14 md:h-16 md:w-16" />
      </template>
    </PageHeader>

    <EmptyState
      v-if="aiStatus && !aiEnabled"
      title="A IA não está configurada neste servidor."
      description="Peça a quem administra o Readex para definir o provedor de IA e a chave de acesso no back-end."
      :image="mascotAi"
    />

    <template v-else-if="aiStatus">
      <div class="flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label="Seções do Readex AI">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          :aria-controls="`ai-panel-${tab.id}`"
          class="chip shrink-0"
          :class="activeTab === tab.id ? 'chip-active' : ''"
          @click="selectTab(tab.id)"
        >
          <AppIcon :name="tab.icon" class="h-4 w-4" />
          {{ tab.name }}
        </button>
      </div>

      <section v-show="activeTab === 'assistente'" id="ai-panel-assistente" role="tabpanel" aria-labelledby="assistant-title" class="card flex min-h-[60dvh] flex-col overflow-hidden">
        <div class="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div class="flex items-center gap-3">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-accent">
              <AppIcon name="sparkles" class="h-5 w-5" />
            </span>
            <div>
              <h2 id="assistant-title" class="text-sm font-bold text-fg">Assistente de leitura</h2>
              <p class="text-[11px] font-semibold text-fg-muted">Conhece a sua estante, suas resenhas e suas preferências.</p>
            </div>
          </div>
          <button
            v-if="!assistant.isEmpty.value"
            type="button"
            :disabled="assistant.clearing.value"
            class="btn btn-ghost btn-sm text-fg-muted hover:text-danger"
            @click="clearConversation"
          >
            <AppIcon name="trash" class="h-4 w-4" />
            <span class="hidden sm:inline">Apagar conversa</span>
          </button>
        </div>

        <div ref="messagesContainer" class="max-h-[65dvh] flex-1 space-y-4 overflow-y-auto px-4 py-5 md:px-6" aria-live="polite">
          <div v-if="assistant.loadingHistory.value" class="space-y-4" aria-busy="true">
            <div class="skeleton ml-auto h-12 w-2/3 rounded-2xl"></div>
            <div class="skeleton h-24 w-5/6 rounded-2xl"></div>
          </div>

          <div v-else-if="assistant.isEmpty.value" class="flex flex-col items-center gap-5 py-6 text-center">
            <MascotImage :src="mascotReading" size-class="h-24 w-24" greet />
            <div class="space-y-1">
              <p class="text-base font-bold text-fg">Olá, {{ firstName }}! Como posso ajudar na sua leitura?</p>
              <p class="mx-auto max-w-md text-xs leading-relaxed text-fg-muted">
                Pergunte em linguagem natural. Uso só os livros da sua estante, suas resenhas e suas preferências para responder, e nunca invento trechos das obras.
              </p>
            </div>
            <div class="flex flex-wrap justify-center gap-2">
              <button v-for="prompt in STARTER_PROMPTS" :key="prompt" type="button" class="chip" :disabled="assistant.sending.value" @click="submitMessage(prompt)">
                {{ prompt }}
              </button>
            </div>
          </div>

          <template v-else>
            <div
              v-for="message in assistant.messages.value"
              :key="message.id"
              class="flex"
              :class="message.role === 'user' ? 'justify-end' : 'justify-start'"
            >
              <div
                class="max-w-[88%] space-y-3 rounded-2xl px-4 py-3 md:max-w-[75%]"
                :class="message.role === 'user' ? 'bg-ink text-ink-fg rounded-br-md' : 'bg-surface-2 text-fg rounded-bl-md'"
              >
                <p v-if="message.role === 'user'" class="whitespace-pre-line text-sm leading-relaxed">{{ message.content }}</p>
                <RichText v-else :text="message.content" />

                <ul v-if="message.meta?.suggestedBooks?.length" class="grid gap-2 sm:grid-cols-2">
                  <li v-for="book in message.meta.suggestedBooks" :key="book.title + book.author">
                    <RouterLink
                      v-if="book.volumeId"
                      :to="`/livro/${book.volumeId}`"
                      class="flex gap-3 rounded-xl border border-border bg-surface p-2.5 transition hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <BookCover :src="book.coverUrl" :title="book.title" size-class="w-10 h-14" rounded="rounded-md" />
                      <span class="min-w-0">
                        <span class="block truncate text-xs font-bold text-fg">{{ book.title }}</span>
                        <span class="block truncate text-[11px] font-semibold text-fg-muted">{{ book.author }}</span>
                        <span class="mt-1 line-clamp-2 block text-[11px] leading-snug text-fg-muted">{{ book.reason }}</span>
                      </span>
                    </RouterLink>
                  </li>
                </ul>

                <p class="text-[10px] font-semibold" :class="message.role === 'user' ? 'text-ink-fg/60' : 'text-fg-muted'">{{ formatTime(message.createdAt) }}</p>
              </div>
            </div>

            <div v-if="assistant.sending.value" class="flex justify-start" role="status" aria-label="O assistente está pensando">
              <div class="flex items-center gap-1 rounded-2xl rounded-bl-md bg-surface-2 px-4 py-3">
                <span class="thinking-dot inline-block h-2 w-2 rounded-full bg-primary"></span>
                <span class="thinking-dot inline-block h-2 w-2 rounded-full bg-primary"></span>
                <span class="thinking-dot inline-block h-2 w-2 rounded-full bg-primary"></span>
              </div>
            </div>

            <div v-if="assistant.latestFollowUps.value.length && !assistant.sending.value" class="flex flex-wrap gap-2">
              <button v-for="prompt in assistant.latestFollowUps.value" :key="prompt" type="button" class="chip" @click="submitMessage(prompt)">
                {{ prompt }}
              </button>
            </div>
          </template>

          <div v-if="assistant.errorMessage.value" role="alert" class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-xs font-semibold text-danger">
            <span>{{ assistant.errorMessage.value }}</span>
            <button type="button" class="btn btn-secondary btn-sm" @click="assistant.retry()">Tentar novamente</button>
          </div>

        </div>

        <form class="border-t border-border p-3 md:p-4" @submit.prevent="submitMessage()">
          <label for="assistant-input" class="sr-only">Mensagem para o assistente</label>
          <div class="flex items-end gap-2">
            <textarea
              id="assistant-input"
              ref="composer"
              v-model="draft"
              rows="1"
              :maxlength="MESSAGE_MAX_LENGTH"
              :disabled="assistant.sending.value"
              placeholder="Pergunte sobre sua próxima leitura..."
              class="input max-h-40 min-h-[48px] flex-1 resize-none py-3"
              @keydown="onComposerKeydown"
            ></textarea>
            <button type="submit" :disabled="assistant.sending.value || !draft.trim()" class="btn btn-primary h-12 w-12 shrink-0 px-0" aria-label="Enviar mensagem">
              <AppIcon name="send" />
            </button>
          </div>
          <div class="mt-2 flex items-center justify-between gap-2">
            <AiBadge label="Respostas geradas por IA. Confira antes de decidir." />
            <span class="text-[10px] font-semibold text-fg-muted">{{ draft.length }}/{{ MESSAGE_MAX_LENGTH }}</span>
          </div>
        </form>
      </section>

      <section v-show="activeTab === 'perfil'" id="ai-panel-perfil" role="tabpanel" class="space-y-6">
        <div v-if="readingProfile.loading.value" class="grid gap-6 lg:grid-cols-3" aria-busy="true">
          <div class="card space-y-3 p-5 lg:col-span-1">
            <div class="skeleton h-4 w-24"></div>
            <div class="skeleton h-10 w-full"></div>
            <div class="skeleton h-10 w-full"></div>
          </div>
          <div class="card space-y-3 p-6 lg:col-span-2">
            <div class="skeleton h-6 w-2/3"></div>
            <div class="skeleton h-4 w-full"></div>
            <div class="skeleton h-4 w-5/6"></div>
            <div class="skeleton h-4 w-3/4"></div>
          </div>
        </div>

        <EmptyState v-else-if="readingProfile.errorMessage.value" title="Não foi possível montar seu perfil." :description="readingProfile.errorMessage.value" :image="mascotAi">
          <button type="button" class="btn btn-primary btn-sm" @click="readingProfile.load()">Tentar novamente</button>
        </EmptyState>

        <template v-else-if="readingProfile.data.value">
          <div class="grid gap-6 lg:grid-cols-3">
            <section class="card space-y-4 p-5 lg:col-span-1" aria-labelledby="profile-stats-title">
              <h2 id="profile-stats-title" class="section-title">Seus números</h2>
              <dl class="grid grid-cols-2 gap-3">
                <div class="rounded-xl bg-surface-2 p-3">
                  <dt class="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Lidos</dt>
                  <dd class="text-xl font-bold text-fg" v-count-up="readingProfile.stats.value?.booksRead ?? 0"></dd>
                </div>
                <div class="rounded-xl bg-surface-2 p-3">
                  <dt class="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Lendo</dt>
                  <dd class="text-xl font-bold text-fg" v-count-up="readingProfile.stats.value?.booksReading ?? 0"></dd>
                </div>
                <div class="rounded-xl bg-surface-2 p-3">
                  <dt class="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Quero ler</dt>
                  <dd class="text-xl font-bold text-fg" v-count-up="readingProfile.stats.value?.wantToRead ?? 0"></dd>
                </div>
                <div class="rounded-xl bg-surface-2 p-3">
                  <dt class="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Nota média</dt>
                  <dd class="text-xl font-bold text-fg">{{ readingProfile.stats.value?.averageRating ?? '–' }}</dd>
                </div>
              </dl>
              <div v-if="readingProfile.stats.value?.topCategories.length" class="space-y-2">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Gêneros mais presentes</p>
                <div class="flex flex-wrap gap-2">
                  <span v-for="category in readingProfile.stats.value.topCategories" :key="category.name" class="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                    {{ category.name }} <span class="opacity-70">· {{ category.count }}</span>
                  </span>
                </div>
              </div>
              <div v-if="readingProfile.stats.value?.topAuthors.length" class="space-y-2">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Autores recorrentes</p>
                <ul class="space-y-1 text-sm font-semibold text-fg">
                  <li v-for="author in readingProfile.stats.value.topAuthors" :key="author.name" class="flex items-center justify-between gap-2">
                    <span class="truncate">{{ author.name }}</span>
                    <span class="text-xs text-fg-muted">{{ author.count }} {{ author.count === 1 ? 'livro' : 'livros' }}</span>
                  </li>
                </ul>
              </div>
              <p class="text-[11px] leading-relaxed text-fg-muted">Números calculados diretamente da sua estante e das suas resenhas, sem IA.</p>
            </section>

            <section class="lg:col-span-2" aria-labelledby="profile-ai-title">
              <EmptyState
                v-if="readingProfile.isInsufficient.value || !readingProfile.profile.value"
                title="Ainda não há dados suficientes para o seu perfil."
                :description="`Adicione pelo menos ${readingProfile.data.value.minimum.books} livros à estante ou escreva uma resenha. Quanto mais você registra, mais específico o perfil fica.`"
                :image="mascotReading"
              >
                <RouterLink to="/explorar" class="btn btn-primary btn-sm">Explorar livros</RouterLink>
              </EmptyState>

              <div v-else class="rounded-2xl bg-hero p-6 text-hero-fg shadow-card md:p-8">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <p class="text-xs font-bold uppercase tracking-widest text-accent">Seu perfil literário</p>
                    <h2 id="profile-ai-title" class="mt-2 text-2xl font-bold leading-tight md:text-3xl">{{ readingProfile.profile.value.headline }}</h2>
                  </div>
                  <button type="button" class="icon-btn text-hero-muted hover:bg-hero-fg/10 hover:text-hero-fg" aria-label="Gerar perfil novamente" title="Gerar novamente" @click="readingProfile.load(true)">
                    <AppIcon name="refresh" />
                  </button>
                </div>

                <p class="mt-4 text-sm leading-relaxed text-hero-muted">{{ readingProfile.profile.value.summary }}</p>

                <div class="mt-4 flex flex-wrap gap-2">
                  <span v-for="trait in readingProfile.profile.value.traits" :key="trait" class="rounded-full border border-hero-fg/20 bg-hero-fg/10 px-3 py-1 text-xs font-bold">
                    {{ trait }}
                  </span>
                </div>

                <div class="mt-6 grid gap-6 md:grid-cols-2">
                  <div class="space-y-2">
                    <h3 class="text-[11px] font-bold uppercase tracking-widest text-accent">Pontos fortes</h3>
                    <ul class="space-y-1.5 text-sm leading-relaxed text-hero-muted">
                      <li v-for="item in readingProfile.profile.value.strengths" :key="item" class="flex gap-2">
                        <AppIcon name="check" class="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        <span>{{ item }}</span>
                      </li>
                    </ul>
                  </div>
                  <div class="space-y-2">
                    <h3 class="text-[11px] font-bold uppercase tracking-widest text-accent">Para diversificar</h3>
                    <ul class="space-y-2 text-sm leading-relaxed text-hero-muted">
                      <li v-for="item in readingProfile.profile.value.diversify" :key="item.suggestion">
                        <span class="font-bold text-hero-fg">{{ item.suggestion }}</span>
                        <span class="block text-xs">{{ item.why }}</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div class="mt-6 rounded-xl border border-hero-fg/15 bg-hero-fg/10 p-4">
                  <p class="text-[11px] font-bold uppercase tracking-widest text-accent">Próximo passo</p>
                  <p class="mt-1 text-sm leading-relaxed">{{ readingProfile.profile.value.nextStep }}</p>
                </div>

                <div class="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-hero-fg/10 pt-3">
                  <AiBadge tone="onDark" label="Gerado por IA a partir dos seus dados" />
                  <span class="text-[11px] font-semibold text-hero-muted">Atualizado em {{ formatDate(readingProfile.data.value.generatedAt) }}</span>
                </div>
              </div>
            </section>
          </div>
        </template>
      </section>

      <section v-show="activeTab === 'recomendacoes'" id="ai-panel-recomendacoes" role="tabpanel" class="space-y-4" aria-labelledby="recs-title">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 id="recs-title" class="text-base font-bold text-fg">Recomendações verificadas</h2>
            <p class="text-xs font-medium text-fg-muted">Cada sugestão é conferida no catálogo antes de aparecer aqui. Livros da sua estante ficam de fora.</p>
          </div>
          <button type="button" :disabled="recommendations.loading.value" class="btn btn-secondary btn-sm shrink-0" @click="recommendations.load(true)">
            <AppIcon name="refresh" class="h-4 w-4" />
            Atualizar
          </button>
        </div>

        <div v-if="recommendations.loading.value" class="grid gap-4 sm:grid-cols-2" aria-busy="true">
          <div v-for="n in 4" :key="n" class="card flex gap-4 p-4">
            <div class="skeleton h-28 w-20 shrink-0"></div>
            <div class="flex-1 space-y-2 py-1">
              <div class="skeleton h-4 w-3/4"></div>
              <div class="skeleton h-3 w-1/2"></div>
              <div class="skeleton h-3 w-full"></div>
              <div class="skeleton h-3 w-5/6"></div>
            </div>
          </div>
        </div>

        <EmptyState v-else-if="recommendations.items.value.length === 0" title="Nenhuma recomendação por enquanto." :description="recommendations.message.value || 'Adicione livros à estante para receber sugestões.'" :image="mascotReading">
          <RouterLink to="/estante" class="btn btn-primary btn-sm">Ver minha estante</RouterLink>
        </EmptyState>

        <div v-else class="grid gap-4 sm:grid-cols-2">
          <article v-for="(item, index) in recommendations.items.value" :key="item.title + item.author" v-reveal="index" class="lift card flex gap-4 p-4">
            <BookCover :src="item.coverUrl" :title="item.title" size-class="w-20 h-28" rounded="rounded-xl" />
            <div class="flex min-w-0 flex-1 flex-col justify-between gap-3">
              <div class="min-w-0">
                <h3 class="line-clamp-2 text-sm font-bold leading-snug text-fg">{{ item.title }}</h3>
                <p class="truncate text-xs font-semibold text-fg-muted">{{ item.author }}</p>
                <p class="mt-2 text-xs leading-relaxed text-fg-muted">{{ item.reason }}</p>
              </div>
              <RouterLink v-if="item.volumeId" :to="`/livro/${item.volumeId}`" class="btn btn-secondary btn-sm self-start">Ver livro</RouterLink>
            </div>
          </article>
        </div>

        <div v-if="recommendations.items.value.length" class="flex flex-wrap items-center justify-between gap-2">
          <AiBadge />
          <span class="text-[11px] font-semibold text-fg-muted">Geradas em {{ formatDate(recommendations.generatedAt.value) }}</span>
        </div>
      </section>
    </template>

    <EmptyState
      v-else-if="aiStatusFailed"
      title="Não foi possível carregar o Readex AI."
      description="Verifique sua conexão e tente novamente em instantes."
      :image="mascotAi"
    >
      <button type="button" class="btn btn-primary btn-sm" @click="loadSections">Tentar novamente</button>
    </EmptyState>

    <LoadingState v-else label="Carregando o Readex AI..." />
  </div>
</template>
