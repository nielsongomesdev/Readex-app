<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiErrorMessage } from '@/services/api'
import { catalogApi, summaryToPayload, volumeToSummary, type BookSummary } from '@/services/books'
import { shelfApi, computeProgress, type ShelfStatus } from '@/services/shelf'
import { knownAvailability, readingApi, type ReadingAvailability, type ReadingText } from '@/services/reading'
import { findOfflineBook } from '@/services/offlineLibrary'
import { saveProgress } from '@/services/progressSync'
import { findPendingProgress } from '@/lib/pendingProgress'
import type { OfflineBook } from '@/lib/offlineBooks'
import { userId } from '@/store/userStore'
import { useToast } from '@/composables/useToast'
import { readerPositionKey, resumeReaderPage, toPhysicalPage } from '@/lib/readerPosition'
import BookCover from '@/components/ui/BookCover.vue'
import ProgressBar from '@/components/ui/ProgressBar.vue'
import QuickPreferences from '@/components/ui/QuickPreferences.vue'
import AppModal from '@/components/ui/AppModal.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import MascotImage from '@/components/ui/MascotImage.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import TextReader from '@/components/reading/TextReader.vue'
import SamplePreview from '@/components/reading/SamplePreview.vue'
import { sampleViewerIdentifiers } from '@/lib/sampleViewer'
import OfflineDownload from '@/components/reading/OfflineDownload.vue'
import ProgressTracker from '@/components/reading/ProgressTracker.vue'
import mascotCelebrate from '@/assets/images/mascote-1.png'
import mascotReading from '@/assets/images/mascote-3.png'

const AUTO_SAVE_DELAY_MS = 1200
const OFFLINE_SAVE_NOTICE = 'Sem conexão. O progresso fica salvo neste aparelho e sincroniza depois.'
const OFFLINE_FINISH_NOTICE = 'Leitura concluída. Ela entra em “Lidos” quando a conexão voltar.'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const bookId = String(route.params.id ?? '')
const positionKey = readerPositionKey(userId.value, bookId)
const book = ref<BookSummary | null>(null)
const loading = ref(true)
const errorMessage = ref('')
const registered = ref(false)

const availability = ref<ReadingAvailability | null>(null)
const checkingAvailability = ref(true)
const text = ref<ReadingText | null>(null)
const loadingText = ref(false)
const textError = ref('')
const availabilityError = ref('')
const readerPage = ref(1)
let readerMoved = false
let offlineNoticeShown = false

const currentPage = ref(0)
const savedPage = ref(0)
const status = ref<ShelfStatus>('Lendo')
const saving = ref(false)
const lastSavedAt = ref<Date | null>(null)
const showFinishedModal = ref(false)
const focusMode = ref(false)
const translatedTitle = ref<string | null>(null)

const pageCount = computed(() => book.value?.pageCount ?? null)
const progress = computed(() => computeProgress(currentPage.value, pageCount.value))
const isDirty = computed(() => currentPage.value !== savedPage.value)
const mode = computed(() => availability.value?.kind ?? 'none')
const displayTitle = computed(() => translatedTitle.value ?? book.value?.title ?? '')
const offlineSource = computed(() =>
  mode.value === 'full' && text.value && availability.value?.full ? { text: text.value, availability: availability.value } : null,
)

const readStoredReaderPage = (): number | null => {
  try {
    const value = Number(localStorage.getItem(positionKey))
    return Number.isInteger(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

const storeReaderPage = (page: number) => {
  try {
    localStorage.setItem(positionKey, String(page))
  } catch {
    return
  }
}

const applyProgress = (pagesRead: number, shelfStatus: ShelfStatus) => {
  status.value = shelfStatus
  currentPage.value = pagesRead
  savedPage.value = pagesRead
}

const applyShelfItem = async () => {
  const res = await shelfApi.list()
  const item = res.data.find((entry) => entry.bookId === bookId)
  if (!item) return
  registered.value = true
  applyProgress(item.pagesRead, item.status)
  if (book.value && !book.value.pageCount && item.book?.pageCount) book.value = { ...book.value, pageCount: item.book.pageCount }
}

const resumeFromProgress = (readerTotal: number) =>
  resumeReaderPage({
    storedReaderPage: readStoredReaderPage(),
    savedPhysicalPage: currentPage.value,
    readerTotal,
    physicalTotal: pageCount.value,
  })

const showText = (loaded: ReadingText) => {
  text.value = loaded
  if (book.value && !book.value.pageCount) book.value = { ...book.value, pageCount: loaded.pageCount }
  readerPage.value = resumeFromProgress(loaded.pageCount)
}

const loadText = async () => {
  loadingText.value = true
  textError.value = ''
  try {
    const res = await readingApi.text(bookId)
    showText(res.data)
  } catch (error) {
    textError.value = getApiErrorMessage(error, 'Não foi possível carregar o texto agora.')
  } finally {
    loadingText.value = false
  }
}

const confirmAvailability = async () => {
  try {
    const res = await readingApi.availability(bookId)
    availability.value = res.data
  } catch {
    return
  }
}

const openKnownText = async (known: ReadingAvailability) => {
  availability.value = known
  checkingAvailability.value = false
  await loadText()
  confirmAvailability()
}

const loadAvailability = async () => {
  const known = knownAvailability(bookId)
  if (known) return openKnownText(known)
  checkingAvailability.value = true
  availabilityError.value = ''
  try {
    const res = await readingApi.availability(bookId)
    availability.value = res.data
    if (res.data.kind === 'full') await loadText()
  } catch (error) {
    availabilityError.value = getApiErrorMessage(error, 'Não foi possível verificar se este livro tem texto disponível.')
  } finally {
    checkingAvailability.value = false
  }
}

const mergeServerProgress = async () => {
  try {
    const res = await shelfApi.list()
    const item = res.data.find((entry) => entry.bookId === bookId)
    if (!item) return
    registered.value = true
    if (item.pagesRead <= currentPage.value || isDirty.value) return
    applyProgress(item.pagesRead, item.status)
    if (!readerMoved && text.value) readerPage.value = resumeFromProgress(text.value.pageCount)
  } catch {
    return
  }
}

const openDownloaded = (offline: OfflineBook) => {
  book.value = offline.book
  availability.value = offline.availability
  checkingAvailability.value = false
  const pending = findPendingProgress(userId.value, bookId)
  if (pending) applyProgress(pending.pagesRead, pending.status)
  showText(offline.text)
  loading.value = false
  mergeServerProgress()
}

const load = async () => {
  loading.value = true
  errorMessage.value = ''
  const offline = await findOfflineBook(bookId)
  if (offline) return openDownloaded(offline)
  try {
    const volumeRes = await catalogApi.getVolume(bookId)
    book.value = volumeToSummary(volumeRes.data)
    await applyShelfItem()
    await loadAvailability()
  } catch (error) {
    book.value = null
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível abrir a sessão de leitura.')
  } finally {
    loading.value = false
  }
}

let autoSave: number | undefined
let queuedFinish: boolean | null = null

const notifySavedOnDevice = (finished: boolean) => {
  if (finished) return toast.info(OFFLINE_FINISH_NOTICE)
  if (offlineNoticeShown) return
  offlineNoticeShown = true
  toast.info(OFFLINE_SAVE_NOTICE)
}

const persistProgress = async (finish: boolean) => {
  if (!book.value) return
  const finished = finish
  const nextStatus: ShelfStatus = finished ? 'Lido' : 'Lendo'
  const pages = finished && pageCount.value ? pageCount.value : currentPage.value
  const outcome = await saveProgress({ book: summaryToPayload(book.value), status: nextStatus, pagesRead: pages, registered: registered.value })
  const synced = outcome === 'saved'
  registered.value = registered.value || synced
  status.value = nextStatus
  savedPage.value = pages
  lastSavedAt.value = new Date()
  if (finished) currentPage.value = pages
  if (!synced) return notifySavedOnDevice(finished)
  if (finished) showFinishedModal.value = true
}

const runQueuedSave = () => {
  if (queuedFinish === null) return
  const finish = queuedFinish
  queuedFinish = null
  if (finish || isDirty.value) save(finish)
}

const save = async (finish = false) => {
  if (!book.value) return
  window.clearTimeout(autoSave)
  if (saving.value) {
    queuedFinish = Boolean(queuedFinish) || finish
    return
  }
  saving.value = true
  try {
    await persistProgress(finish)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível salvar o progresso.'))
  } finally {
    saving.value = false
  }
  runQueuedSave()
}

const saveIfDirty = () => {
  if (isDirty.value) save()
}

watch(currentPage, () => {
  window.clearTimeout(autoSave)
  if (!isDirty.value || loading.value) return
  autoSave = window.setTimeout(saveIfDirty, AUTO_SAVE_DELAY_MS)
})

const onReaderPageChange = (page: number) => {
  if (!text.value) return
  readerMoved = true
  readerPage.value = page
  storeReaderPage(page)
  currentPage.value = Math.max(currentPage.value, toPhysicalPage(page, text.value.pageCount, pageCount.value))
}

const onReaderFinished = () => {
  if (text.value) storeReaderPage(text.value.pageCount)
  save(true)
}

const exit = () => {
  router.push(`/livro/${bookId}`)
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && !focusMode.value) exit()
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  load()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.clearTimeout(autoSave)
  saveIfDirty()
})
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-bg text-fg">
    <header v-if="!focusMode" class="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-border/60 bg-surface/80 px-3 backdrop-blur-xl md:px-6">
      <button type="button" class="btn btn-ghost btn-sm -ml-1 text-fg" aria-label="Sair da sessão de leitura" @click="exit">
        <AppIcon name="arrow-left" class="h-5 w-5" />
        <span class="hidden sm:inline">Voltar ao livro</span>
      </button>
      <div class="min-w-0 flex-1 text-center">
        <p class="truncate text-sm font-bold text-fg">{{ displayTitle || 'Sessão de leitura' }}</p>
        <p v-if="book" class="truncate text-[11px] font-semibold text-fg-muted">{{ book.author }}</p>
      </div>
      <QuickPreferences placement="bottom" align="right" />
    </header>

    <main class="mx-auto w-full flex-1 px-4 py-6 md:px-8 md:py-10" :class="mode === 'full' && text ? 'max-w-4xl pb-36' : 'max-w-3xl'">
      <div v-if="loading" class="space-y-6" aria-busy="true">
        <div class="card flex gap-5 p-6"><div class="skeleton h-36 w-24"></div><div class="flex-1 space-y-3"><div class="skeleton h-6 w-2/3"></div><div class="skeleton h-4 w-1/3"></div><div class="skeleton h-2 w-full"></div></div></div>
        <div class="card p-6"><div class="skeleton h-24 w-full"></div></div>
      </div>

      <EmptyState v-else-if="!book" title="Não foi possível abrir a sessão." :description="errorMessage" :image="mascotReading">
        <button type="button" class="btn btn-primary btn-sm" @click="load">Tentar novamente</button>
        <RouterLink to="/estante" class="btn btn-secondary btn-sm">Voltar para a estante</RouterLink>
      </EmptyState>

      <div v-else class="space-y-6">
        <section v-if="!focusMode" class="card p-5 md:p-6">
          <div class="flex gap-5">
            <BookCover :src="book.cover" :title="book.title" size-class="w-24 h-36" rounded="rounded-xl" eager />
            <div class="flex min-w-0 flex-1 flex-col justify-between">
              <div>
                <p class="section-title">
                  {{ mode === 'full' ? 'Leitura completa' : mode === 'sample' ? 'Amostra oficial' : 'Sessão de leitura' }}
                </p>
                <h1 class="mt-1 line-clamp-2 text-lg font-bold leading-snug text-fg md:text-xl">{{ displayTitle }}</h1>
                <p class="truncate text-sm font-medium text-fg-muted">{{ book.author }}</p>
              </div>
              <div class="space-y-2">
                <div class="flex items-center justify-between text-xs font-bold text-gold">
                  <span v-if="pageCount">{{ currentPage }} de {{ pageCount }} páginas</span>
                  <span v-else>{{ currentPage }} páginas lidas</span>
                  <span v-if="pageCount">{{ progress }}%</span>
                </div>
                <ProgressBar v-if="pageCount" :value="progress" size="sm" label="Progresso da leitura" :animated="false" />
              </div>
            </div>
          </div>
          <div v-if="offlineSource" class="mt-4 border-t border-border pt-3">
            <OfflineDownload :book="book" :text="offlineSource.text" :availability="offlineSource.availability" />
          </div>
        </section>

        <LoadingState v-if="checkingAvailability" label="Verificando se o texto está disponível..." />

        <template v-else-if="mode === 'full'">
          <LoadingState v-if="loadingText" label="Carregando o texto da obra..." />
          <EmptyState v-else-if="textError || !text" title="O texto não carregou." :description="textError" :image="mascotReading">
            <button type="button" class="btn btn-primary btn-sm" @click="loadText">Tentar novamente</button>
          </EmptyState>
          <template v-else>
            <TextReader
              :pages="text.pages"
              :page="readerPage"
              :title="book.title"
              @update:page="onReaderPageChange"
              @finished="onReaderFinished"
              @update:focus="(active) => (focusMode = active)"
              @update:translated-title="(title) => (translatedTitle = title)"
            />
            <p v-if="!focusMode" class="text-center text-[11px] font-medium text-fg-muted">
              Texto em domínio público, do Project Gutenberg.
              <a v-if="availability?.external.gutenbergUrl" :href="availability.external.gutenbergUrl" target="_blank" rel="noopener noreferrer" class="font-bold text-primary hover:underline">Ver fonte</a>
            </p>
          </template>
        </template>

        <template v-else>
          <SamplePreview v-if="mode === 'sample' && availability?.sample" :identifiers="sampleViewerIdentifiers(availability.sample)" :web-url="availability.sample.webUrl" />
          <section v-else-if="availabilityError" class="card-muted flex flex-wrap items-center justify-between gap-3 p-4" role="alert">
            <div class="flex min-w-0 flex-1 items-start gap-3">
              <AppIcon name="info" class="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p class="text-xs leading-relaxed text-fg-muted">{{ availabilityError }} Enquanto isso, você pode registrar o progresso abaixo.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm min-h-[44px] sm:min-h-[36px]" @click="loadAvailability">Tentar novamente</button>
          </section>
          <section v-else class="card-muted flex items-start gap-3 p-4">
            <AppIcon name="info" class="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <p class="text-xs leading-relaxed text-fg-muted">
              Este livro não tem texto disponível no Readex: não é domínio público e a editora não liberou amostra. Leia no seu exemplar e registre o progresso abaixo.
              <a v-if="availability?.external.openLibraryUrl" :href="availability.external.openLibraryUrl" target="_blank" rel="noopener noreferrer" class="font-bold text-primary hover:underline">Ver no Open Library</a>
            </p>
          </section>
          <ProgressTracker
            :current-page="currentPage"
            :page-count="pageCount"
            :saving="saving"
            :is-dirty="isDirty"
            :last-saved-at="lastSavedAt"
            @update:current-page="(page) => (currentPage = page)"
            @save="save()"
            @finish="save(true)"
          />
        </template>
      </div>
    </main>

    <AppModal :open="showFinishedModal" title="Parabéns, leitura concluída!" hide-close :close-on-backdrop="false" @close="showFinishedModal = false">
      <div class="flex flex-col items-center gap-4 text-center">
        <MascotImage :src="mascotCelebrate" size-class="h-28 w-28" greet />
        <p class="text-sm leading-relaxed text-fg-muted">
          Você concluiu <strong class="text-fg">{{ book?.title }}</strong>. O livro foi movido para “Lidos”. Que tal registrar o que achou?
        </p>
      </div>
      <template #footer>
        <RouterLink to="/estante" class="btn btn-secondary">Voltar para a estante</RouterLink>
        <RouterLink :to="`/livro/${bookId}/resenha`" class="btn btn-accent">Escrever resenha</RouterLink>
      </template>
    </AppModal>
  </div>
</template>
