import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { detectTextLanguage } from '@/lib/textLanguage'
import { canTranslateToPortuguese, createPageTranslator, type PageTranslator } from '@/services/pageTranslator'
import { useToast } from './useToast'

type TranslationStatus = 'idle' | 'preparing' | 'translating'

const FAILURE_MESSAGE = 'Não foi possível traduzir esta página. O texto original continua disponível.'

export function usePageTranslation(pages: () => string[], currentPage: () => number, title: () => string) {
  const toast = useToast()
  const browserSupportsIt = ref(false)
  const active = ref(false)
  const status = ref<TranslationStatus>('idle')
  const downloadPercent = ref(0)
  const translations = ref(new Map<number, string>())
  const titleTranslation = ref<string | null>(null)
  const pageRequests = new Map<number, Promise<string>>()
  let translatorRequest: Promise<PageTranslator> | null = null
  let titleRequest: Promise<string> | null = null
  let translatorReady = false
  let pendingRequests = 0

  const isEnglish = computed(() => detectTextLanguage(pages()) === 'en')
  const available = computed(() => browserSupportsIt.value && isEnglish.value)
  const translatedText = computed(() => (active.value ? (translations.value.get(currentPage()) ?? null) : null))
  const translatedTitle = computed(() => (active.value ? titleTranslation.value : null))
  const waiting = computed(() => active.value && status.value !== 'idle' && translatedText.value === null)

  const forgetTranslator = (error: unknown) => {
    translatorRequest = null
    throw error
  }

  const loadTranslator = () => {
    translatorRequest ??= createPageTranslator((fraction) => (downloadPercent.value = Math.round(fraction * 100))).catch(forgetTranslator)
    return translatorRequest
  }

  const translatePage = async (page: number) => {
    status.value = translatorReady ? 'translating' : 'preparing'
    const translator = await loadTranslator()
    translatorReady = true
    status.value = 'translating'
    return translator.translatePage(pages()[page - 1] ?? '')
  }

  const requestPage = (page: number) => {
    const known = pageRequests.get(page)
    if (known) return known
    const request = translatePage(page).finally(() => pageRequests.delete(page))
    pageRequests.set(page, request)
    return request
  }

  const reportFailure = () => {
    if (active.value) toast.error(FAILURE_MESSAGE)
    active.value = false
  }

  const refresh = async () => {
    const page = currentPage()
    if (!active.value || translations.value.has(page)) return
    pendingRequests += 1
    try {
      const translated = await requestPage(page)
      translations.value = new Map(translations.value).set(page, translated)
    } catch {
      reportFailure()
    } finally {
      pendingRequests -= 1
      if (pendingRequests === 0) status.value = 'idle'
    }
  }

  const translateTitle = async () => {
    if (!active.value || !title().trim()) return
    titleRequest ??= loadTranslator().then((translator) => translator.translatePage(title()))
    try {
      titleTranslation.value = await titleRequest
    } catch {
      titleRequest = null
    }
  }

  const toggle = () => {
    active.value = !active.value
    void translateTitle()
    return refresh()
  }

  watch(currentPage, refresh)

  onMounted(async () => {
    browserSupportsIt.value = await canTranslateToPortuguese()
  })

  onBeforeUnmount(() => {
    translatorRequest?.then((translator) => translator.release()).catch(() => undefined)
  })

  return { available, active, status, waiting, downloadPercent, translatedText, translatedTitle, toggle }
}
