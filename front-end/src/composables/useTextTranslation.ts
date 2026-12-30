import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { detectTextLanguage } from '@/lib/textLanguage'
import { TRANSLATION_DISCLAIMER, canTranslateToPortuguese, createPageTranslator, type PageTranslator } from '@/services/pageTranslator'
import { useToast } from './useToast'

type TranslationStatus = 'idle' | 'preparing' | 'translating'

const MIN_STOPWORDS_IN_SHORT_TEXT = 5
const FAILURE_MESSAGE = 'Não foi possível traduzir agora. O texto original continua disponível.'

export function useTextTranslation<Key extends string>(texts: () => Record<Key, string>) {
  const toast = useToast()
  const browserSupportsIt = ref(false)
  const active = ref(false)
  const status = ref<TranslationStatus>('idle')
  const downloadPercent = ref(0)
  const translations = ref<Record<Key, string> | null>(null)
  let translatorRequest: Promise<PageTranslator> | null = null

  const originals = () => Object.entries<string>(texts()) as [Key, string][]

  const isEnglish = computed(() => {
    const sample = originals()
      .map(([, text]) => text)
      .join(' ')
    return detectTextLanguage([sample], MIN_STOPWORDS_IN_SHORT_TEXT) === 'en'
  })
  const available = computed(() => browserSupportsIt.value && isEnglish.value)
  const translated = computed(() => (active.value ? translations.value : null))
  const waiting = computed(() => active.value && translations.value === null)
  const notice = computed(() => {
    if (!waiting.value) return TRANSLATION_DISCLAIMER
    if (status.value === 'preparing') return `Preparando o tradutor: ${downloadPercent.value}%. Você pode voltar ao original a qualquer momento.`
    return 'Traduzindo...'
  })

  const translateAll = async () => {
    status.value = 'preparing'
    translatorRequest ??= createPageTranslator((fraction) => (downloadPercent.value = Math.round(fraction * 100)))
    const translator = await translatorRequest
    status.value = 'translating'
    const result = {} as Record<Key, string>
    for (const [key, text] of originals()) {
      result[key] = text.trim() ? await translator.translatePage(text) : text
    }
    return result
  }

  const reportFailure = () => {
    translatorRequest = null
    if (active.value) toast.error(FAILURE_MESSAGE)
    active.value = false
  }

  const toggle = async () => {
    active.value = !active.value
    if (!active.value || translations.value || status.value !== 'idle') return
    try {
      translations.value = await translateAll()
    } catch {
      reportFailure()
    } finally {
      status.value = 'idle'
    }
  }

  onMounted(async () => {
    browserSupportsIt.value = await canTranslateToPortuguese()
  })

  onBeforeUnmount(() => {
    translatorRequest?.then((translator) => translator.release()).catch(() => undefined)
  })

  return { available, active, waiting, notice, translated, toggle }
}
