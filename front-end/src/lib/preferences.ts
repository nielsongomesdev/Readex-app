import { computed, ref, watch } from 'vue'

export type ThemePreference = 'light' | 'dark' | 'system'
export type FontScale = 'small' | 'medium' | 'large'

interface StoredPreferences {
  theme?: ThemePreference
  fontScale?: FontScale
}

const STORAGE_KEY = 'readex-prefs'
const THEME_TRANSITION_MS = 350

const FONT_SIZES: Record<FontScale, string> = {
  small: '15px',
  medium: '16px',
  large: '17.5px',
}

const THEME_COLORS = {
  light: '#FAF7F0',
  dark: '#0E131F',
}

export const THEME_OPTIONS: { value: ThemePreference; label: string; description: string }[] = [
  { value: 'light', label: 'Claro', description: 'Fundo claro, ideal para ambientes iluminados.' },
  { value: 'dark', label: 'Escuro', description: 'Fundo escuro, confortável à noite.' },
  { value: 'system', label: 'Sistema', description: 'Acompanha a preferência do seu dispositivo.' },
]

export const FONT_OPTIONS: { value: FontScale; label: string; short: string }[] = [
  { value: 'small', label: 'Pequena', short: 'A' },
  { value: 'medium', label: 'Média', short: 'A' },
  { value: 'large', label: 'Grande', short: 'A' },
]

const isTheme = (value: unknown): value is ThemePreference => value === 'light' || value === 'dark' || value === 'system'
const isFontScale = (value: unknown): value is FontScale => value === 'small' || value === 'medium' || value === 'large'

function loadStored(): StoredPreferences {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as StoredPreferences
    const result: StoredPreferences = {}
    if (isTheme(parsed.theme)) result.theme = parsed.theme
    if (isFontScale(parsed.fontScale)) result.fontScale = parsed.fontScale
    return result
  } catch {
    return {}
  }
}

const stored = loadStored()
const media = typeof window !== 'undefined' && 'matchMedia' in window ? window.matchMedia('(prefers-color-scheme: dark)') : null

export const theme = ref<ThemePreference>(stored.theme ?? 'system')
export const fontScale = ref<FontScale>(stored.fontScale ?? 'medium')
const systemDark = ref(media?.matches ?? false)

export const isDark = computed(() => theme.value === 'dark' || (theme.value === 'system' && systemDark.value))
export const resolvedTheme = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'))

let transitionTimer: number | undefined

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: theme.value, fontScale: fontScale.value }))
  } catch {
    return
  }
}

function applyToDocument(animate: boolean) {
  const root = document.documentElement
  if (animate) {
    root.classList.add('theme-transition')
    window.clearTimeout(transitionTimer)
    transitionTimer = window.setTimeout(() => root.classList.remove('theme-transition'), THEME_TRANSITION_MS)
  }
  root.classList.toggle('dark', isDark.value)
  root.style.fontSize = FONT_SIZES[fontScale.value]

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = isDark.value ? THEME_COLORS.dark : THEME_COLORS.light
}

export function setTheme(value: ThemePreference) {
  theme.value = value
}

export function toggleTheme() {
  theme.value = isDark.value ? 'light' : 'dark'
}

export function setFontScale(value: FontScale) {
  fontScale.value = value
}

export function initPreferences() {
  applyToDocument(false)
  media?.addEventListener('change', (event) => {
    systemDark.value = event.matches
  })
  watch([theme, fontScale, systemDark], () => {
    persist()
    applyToDocument(true)
  })
}
