import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { detectTextLanguage } from '@/lib/textLanguage'
import {
  TRANSLATION_DISCLAIMERS,
  canTranslateToPortuguese,
  createPageTranslator,
  translationFailureMessage,
  type PageTranslator,
  type TranslationSource,
} from '@/services/pageTranslator'
import { useToast } from './useToast'

type TranslationStatus = 'idle' | 'preparing' | 'translating'

const MIN_STOPWORDS_IN_SHORT_TEXT = 5

const isEnglish = (group: string[]) => detectTextLanguage([group.join(' ')], MIN_STOPWORDS_IN_SHORT_TEXT) === 'en'

export function useTextTranslation(textGroups: () => string[][]) {
  const toast = useToast()
  const canTranslate = ref(false)
  const source = ref<TranslationSource>('device')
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
  const available = computed(() => canTranslate.value && englishTexts.value.length > 0)
  const waiting = computed(() => active.value && pendingTexts.value.length > 0)
  const notice = computed(() => {
    if (!waiting.value) return TRANSLATION_DISCLAIMERS[source.value]
    if (status.value === 'preparing') return `Preparando o tradutor: ${downloadPercent.value}%. Você pode voltar ao original a qualquer momento.`
    return 'Traduzindo...'
  })

  const shown = (text: string) => (active.value ? (translations.value.get(text) ?? text) : text)

  const reportFailure = (error: unknown) => {
    translatorRequest = null
    if (active.value) toast.error(translationFailureMessage(error))
    active.value = false
  }

  const storeTranslations = (originals: string[], translated: string[]) => {
    const next = new Map(translations.value)
    originals.forEach((original, index) => next.set(original, translated[index] || original))
    translations.value = next
  }

  const translatePending = async () => {
    if (status.value !== 'idle') return
    status.value = 'preparing'
    try {
      translatorRequest ??= createPageTranslator((fraction) => (downloadPercent.value = Math.round(fraction * 100)))
      const translator = await translatorRequest
      source.value = translator.source
      status.value = 'translating'
      while (active.value && pendingTexts.value.length > 0) {
        const originals = pendingTexts.value
        storeTranslations(originals, await translator.translateTexts(originals))
      }
    } catch (error) {
      reportFailure(error)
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
    canTranslate.value = await canTranslateToPortuguese()
  })

  onBeforeUnmount(() => {
    translatorRequest?.then((translator) => translator.release()).catch(() => undefined)
  })

  return { available, active, waiting, notice, shown, toggle }
}
