import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { detectTextLanguage } from '@/lib/textLanguage'
import { TRANSLATION_DISCLAIMER, canTranslateToPortuguese, createPageTranslator, type PageTranslator } from '@/services/pageTranslator'
import { useToast } from './useToast'

type TranslationStatus = 'idle' | 'preparing' | 'translating'

const MIN_STOPWORDS_IN_SHORT_TEXT = 5
const FAILURE_MESSAGE = 'Não foi possível traduzir agora. O texto original continua disponível.'

const isEnglish = (group: string[]) => detectTextLanguage([group.join(' ')], MIN_STOPWORDS_IN_SHORT_TEXT) === 'en'

export function useTextTranslation(textGroups: () => string[][]) {
  const toast = useToast()
  const browserSupportsIt = ref(false)
  const active = ref(false)
  const status = ref<TranslationStatus>('idle')
  const downloadPercent = ref(0)
  const translations = ref(new Map<string, string>())
  let translatorRequest: Promise<PageTranslator> | null = null

  const englishTexts = computed(() => [
    ...new Set(
      textGroups()
        .filter(isEnglish)
        .flat()
        .filter((text) => text.trim()),
    ),
  ])
  const pendingTexts = computed(() => englishTexts.value.filter((text) => !translations.value.has(text)))
  const available = computed(() => browserSupportsIt.value && englishTexts.value.length > 0)
  const waiting = computed(() => active.value && pendingTexts.value.length > 0)
  const notice = computed(() => {
    if (!waiting.value) return TRANSLATION_DISCLAIMER
    if (status.value === 'preparing') return `Preparando o tradutor: ${downloadPercent.value}%. Você pode voltar ao original a qualquer momento.`
    return 'Traduzindo...'
  })

  const shown = (text: string) => (active.value ? (translations.value.get(text) ?? text) : text)

  const reportFailure = () => {
    translatorRequest = null
    if (active.value) toast.error(FAILURE_MESSAGE)
    active.value = false
  }

  const translatePending = async () => {
    if (status.value !== 'idle') return
    status.value = 'preparing'
    try {
      translatorRequest ??= createPageTranslator((fraction) => (downloadPercent.value = Math.round(fraction * 100)))
      const translator = await translatorRequest
      status.value = 'translating'
      for (let text = pendingTexts.value[0]; active.value && text !== undefined; text = pendingTexts.value[0]) {
        translations.value = new Map(translations.value).set(text, await translator.translatePage(text))
      }
    } catch {
      reportFailure()
    } finally {
      status.value = 'idle'
    }
  }

  const toggle = () => {
    active.value = !active.value
    return active.value ? translatePending() : Promise.resolve()
  }

  watch(pendingTexts, (pending) => {
    if (active.value && pending.length > 0) void translatePending()
  })

  onMounted(async () => {
    browserSupportsIt.value = await canTranslateToPortuguese()
  })

  onBeforeUnmount(() => {
    translatorRequest?.then((translator) => translator.release()).catch(() => undefined)
  })

  return { available, active, waiting, notice, shown, toggle }
}
