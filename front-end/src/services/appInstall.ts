import { computed, ref } from 'vue'

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallMode = 'prompt' | 'manual-ios' | 'unavailable'

const pendingPrompt = ref<InstallPromptEvent | null>(null)
const installed = ref(false)
const onIos = ref(false)

const runsAsInstalledApp = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

const isAppleTouchDevice = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

export const installMode = computed<InstallMode>(() => {
  if (installed.value) return 'unavailable'
  if (pendingPrompt.value) return 'prompt'
  return onIos.value ? 'manual-ios' : 'unavailable'
})

export async function promptInstall(): Promise<boolean> {
  const prompt = pendingPrompt.value
  if (!prompt) return false
  pendingPrompt.value = null
  await prompt.prompt()
  const { outcome } = await prompt.userChoice
  return outcome === 'accepted'
}

export function watchAppInstall() {
  installed.value = runsAsInstalledApp()
  onIos.value = isAppleTouchDevice()

  const keepPrompt = (event: Event) => {
    event.preventDefault()
    pendingPrompt.value = event as InstallPromptEvent
  }
  const markInstalled = () => {
    installed.value = true
    pendingPrompt.value = null
  }

  window.addEventListener('beforeinstallprompt', keepPrompt)
  window.addEventListener('appinstalled', markInstalled)

  return () => {
    window.removeEventListener('beforeinstallprompt', keepPrompt)
    window.removeEventListener('appinstalled', markInstalled)
    pendingPrompt.value = null
    installed.value = false
    onIos.value = false
  }
}
