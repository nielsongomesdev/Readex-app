import { isAxiosError } from 'axios'
import { splitIntoBatches, type BatchLimits } from '@/lib/translationBatches'
import { isAuthenticated } from '@/store/userStore'
import { aiApi, hasAiFeature, useAiStatus } from './ai'
import { getApiErrorMessage } from './api'

const SOURCE_LANGUAGE = 'en'
const TARGET_LANGUAGE = 'pt'
const UNAVAILABLE = 'unavailable'
const PARAGRAPH_BREAK = /\n\n+/
const DEVICE_CHECK_TIMEOUT_MS = 3000
const SERVER_BATCH: BatchLimits = { maxTexts: 12, maxCharacters: 6000 }
const GENERIC_FAILURE = 'Não foi possível traduzir agora.'
const BROWSER_TRANSLATION_HINT = 'Para ler em português mesmo assim, use a opção "Traduzir" no menu do navegador.'

export type TranslationSource = 'device' | 'server'

export const TRANSLATION_DISCLAIMERS: Record<TranslationSource, string> = {
  device: 'Tradução automática feita no seu aparelho. Pode conter erros.',
  server: 'Tradução automática feita por IA. Pode conter erros.',
}

interface LanguagePair {
  sourceLanguage: string
  targetLanguage: string
}

interface DownloadMonitor {
  addEventListener(type: 'downloadprogress', listener: (event: { loaded: number }) => void): void
}

interface BrowserTranslator {
  translate(text: string): Promise<string>
  destroy?(): void
}

interface BrowserTranslatorFactory {
  availability(pair: LanguagePair): Promise<string>
  create(options: LanguagePair & { monitor?: (monitor: DownloadMonitor) => void }): Promise<BrowserTranslator>
}

export interface PageTranslator {
  source: TranslationSource
  translatePage(text: string): Promise<string>
  translateTexts(texts: string[]): Promise<string[]>
  release(): void
}

const LANGUAGE_PAIR: LanguagePair = { sourceLanguage: SOURCE_LANGUAGE, targetLanguage: TARGET_LANGUAGE }

const browserTranslator = () => (globalThis as { Translator?: BrowserTranslatorFactory }).Translator ?? null

function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Translator did not answer')), milliseconds)
  })
  return Promise.race([promise, expired]).finally(() => clearTimeout(timer))
}

const deviceChecks = new WeakMap<BrowserTranslatorFactory, Promise<boolean>>()

async function answersInTime(factory: BrowserTranslatorFactory): Promise<boolean> {
  try {
    return (await withTimeout(factory.availability(LANGUAGE_PAIR), DEVICE_CHECK_TIMEOUT_MS)) !== UNAVAILABLE
  } catch {
    return false
  }
}

function deviceCanTranslate(): Promise<boolean> {
  const factory = browserTranslator()
  if (!factory) return Promise.resolve(false)
  const check = deviceChecks.get(factory) ?? answersInTime(factory)
  deviceChecks.set(factory, check)
  return check
}

async function serverCanTranslate(): Promise<boolean> {
  if (!isAuthenticated()) return false
  await useAiStatus().ready
  return hasAiFeature('translation')
}

export async function canTranslateToPortuguese(): Promise<boolean> {
  return (await deviceCanTranslate()) || (await serverCanTranslate())
}

export function translationFailureMessage(error: unknown): string {
  const reason = isAxiosError(error) ? getApiErrorMessage(error, GENERIC_FAILURE) : GENERIC_FAILURE
  return `${reason} ${BROWSER_TRANSLATION_HINT}`
}

async function translateParagraphs(translator: BrowserTranslator, text: string): Promise<string> {
  const translated: string[] = []
  for (const paragraph of text.split(PARAGRAPH_BREAK)) {
    translated.push(paragraph.trim() ? await translator.translate(paragraph) : paragraph)
  }
  return translated.join('\n\n')
}

async function createDeviceTranslator(factory: BrowserTranslatorFactory, onDownloadProgress: (fraction: number) => void): Promise<PageTranslator> {
  const translator = await factory.create({
    ...LANGUAGE_PAIR,
    monitor: (monitor) => monitor.addEventListener('downloadprogress', (event) => onDownloadProgress(event.loaded)),
  })
  const translatePage = (text: string) => translateParagraphs(translator, text)
  return {
    source: 'device',
    translatePage,
    translateTexts: async (texts) => {
      const translated: string[] = []
      for (const text of texts) translated.push(await translatePage(text))
      return translated
    },
    release: () => translator.destroy?.(),
  }
}

async function translateOnServer(texts: string[]): Promise<string[]> {
  const translated: string[] = []
  for (const batch of splitIntoBatches(texts, SERVER_BATCH)) {
    const { data } = await aiApi.translate(batch)
    translated.push(...batch.map((text, index) => data.translations[index] || text))
  }
  return translated
}

const serverTranslator: PageTranslator = {
  source: 'server',
  translatePage: async (text) => (await translateOnServer([text]))[0] ?? text,
  translateTexts: translateOnServer,
  release: () => undefined,
}

export async function createPageTranslator(onDownloadProgress: (fraction: number) => void): Promise<PageTranslator> {
  const factory = browserTranslator()
  if (factory && (await deviceCanTranslate())) {
    try {
      return await createDeviceTranslator(factory, onDownloadProgress)
    } catch (error) {
      if (!(await serverCanTranslate())) throw error
      return serverTranslator
    }
  }
  if (await serverCanTranslate()) return serverTranslator
  throw new Error('Translator unavailable')
}
