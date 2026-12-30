export type TextLanguage = 'en' | 'pt'

const STOPWORDS: Record<TextLanguage, ReadonlySet<string>> = {
  en: new Set(['the', 'and', 'of', 'to', 'was', 'that', 'with', 'his', 'her', 'it', 'had', 'you', 'not', 'for']),
  pt: new Set(['de', 'que', 'não', 'uma', 'para', 'com', 'os', 'as', 'em', 'um', 'do', 'da', 'se', 'por']),
}

const SAMPLE_PAGES = 4
const MIN_STOPWORDS = 40
const DOMINANCE_RATIO = 3

function samplePages(pages: string[]): string[] {
  const middle = Math.floor(pages.length / 2)
  return pages.slice(middle, middle + SAMPLE_PAGES)
}

function countStopwords(words: string[], language: TextLanguage): number {
  return words.filter((word) => STOPWORDS[language].has(word)).length
}

export function detectTextLanguage(pages: string[], minStopwords: number = MIN_STOPWORDS): TextLanguage | null {
  const words = samplePages(pages).join(' ').toLowerCase().match(/\p{L}+/gu) ?? []
  const english = countStopwords(words, 'en')
  const portuguese = countStopwords(words, 'pt')
  if (english + portuguese < minStopwords) return null
  if (english >= portuguese * DOMINANCE_RATIO) return 'en'
  if (portuguese >= english * DOMINANCE_RATIO) return 'pt'
  return null
}
