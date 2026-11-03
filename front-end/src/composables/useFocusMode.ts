import { onBeforeUnmount, ref } from 'vue'

const CONTROLS_HIDE_DELAY_MS = 2500

async function requestFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen()
    }
  } catch {
    return
  }
}

async function exitFullscreen() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen()
  } catch {
    return
  }
}

export function useFocusMode() {
  const active = ref(false)
  const controlsVisible = ref(true)
  let hideTimer: number | undefined

  const scheduleHide = () => {
    window.clearTimeout(hideTimer)
    if (!active.value) return
    hideTimer = window.setTimeout(() => {
      controlsVisible.value = false
    }, CONTROLS_HIDE_DELAY_MS)
  }

  const revealControls = () => {
    controlsVisible.value = true
    scheduleHide()
  }

  const keepControls = () => {
    window.clearTimeout(hideTimer)
    controlsVisible.value = true
  }

  const onFullscreenChange = () => {
    if (!document.fullscreenElement && active.value) exit()
  }

  const enter = async () => {
    active.value = true
    revealControls()
    document.addEventListener('fullscreenchange', onFullscreenChange)
    await requestFullscreen()
  }

  const exit = async () => {
    active.value = false
    window.clearTimeout(hideTimer)
    controlsVisible.value = true
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    await exitFullscreen()
  }

  const toggle = () => (active.value ? exit() : enter())

  onBeforeUnmount(() => {
    window.clearTimeout(hideTimer)
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    exitFullscreen()
  })

  return { active, controlsVisible, enter, exit, toggle, revealControls, keepControls }
}
