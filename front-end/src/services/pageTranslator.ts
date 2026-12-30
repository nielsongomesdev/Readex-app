const SOURCE_LANGUAGE = 'en'
const TARGET_LANGUAGE = 'pt'
const UNAVAILABLE = 'unavailable'
const PARAGRAPH_BREAK = /\n\n+/

export const TRANSLATION_DISCLAIMER = 'Tradução automática feita no seu aparelho. Pode conter erros.'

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
  translatePage(text: string): Promise<string>
  release(): void
}

const LANGUAGE_PAIR: LanguagePair = { sourceLanguage: SOURCE_LANGUAGE, targetLanguage: TARGET_LANGUAGE }

const browserTranslator = () => (globalThis as { Translator?: BrowserTranslatorFactory }).Translator ?? null

export async function canTranslateToPortuguese(): Promise<boolean> {
  const factory = browserTranslator()
  if (!factory) return false
  try {
    return (await factory.availability(LANGUAGE_PAIR)) !== UNAVAILABLE
  } catch {
    return false
  }
}

async function translateParagraphs(translator: BrowserTranslator, text: string): Promise<string> {
  const translated: string[] = []
  for (const paragraph of text.split(PARAGRAPH_BREAK)) {
    translated.push(paragraph.trim() ? await translator.translate(paragraph) : paragraph)
  }
  return translated.join('\n\n')
}

export async function createPageTranslator(onDownloadProgress: (fraction: number) => void): Promise<PageTranslator> {
  const factory = browserTranslator()
  if (!factory) throw new Error('Translator unavailable')
  const translator = await factory.create({
    ...LANGUAGE_PAIR,
    monitor: (monitor) => monitor.addEventListener('downloadprogress', (event) => onDownloadProgress(event.loaded)),
  })
  return {
    translatePage: (text) => translateParagraphs(translator, text),
    release: () => translator.destroy?.(),
  }
}
