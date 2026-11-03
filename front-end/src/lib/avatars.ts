import mascot1 from '../assets/images/mascote-1.png'
import mascot2 from '../assets/images/mascote-2.png'
import mascot3 from '../assets/images/mascote-3.png'
import mascot4 from '../assets/images/mascote-4.png'
import mascot6 from '../assets/images/mascote-6.png'

export const PRESET_PREFIX = 'preset:'

export const AVATAR_PRESETS: { id: string; src: string; label: string }[] = [
  { id: 'mascot-3', src: mascot3, label: 'Mascote lendo' },
  { id: 'mascot-1', src: mascot1, label: 'Mascote feliz' },
  { id: 'mascot-2', src: mascot2, label: 'Mascote acenando' },
  { id: 'mascot-4', src: mascot4, label: 'Mascote correndo' },
  { id: 'mascot-6', src: mascot6, label: 'Mascote curioso' },
]

export const DEFAULT_AVATAR_PRESET = `${PRESET_PREFIX}mascot-3`

export function presetValue(id: string): string {
  return `${PRESET_PREFIX}${id}`
}

export function resolveAvatar(value: string | null | undefined): string {
  if (!value) return ''
  if (value.startsWith(PRESET_PREFIX)) {
    const id = value.slice(PRESET_PREFIX.length)
    return AVATAR_PRESETS.find((preset) => preset.id === id)?.src ?? ''
  }
  if (value.startsWith('https://') || value.startsWith('data:image/')) return value
  return ''
}
