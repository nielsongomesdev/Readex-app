import { computed, getCurrentScope, onScopeDispose, ref } from 'vue'

const TICK_MS = 1000
const SECONDS_PER_MINUTE = 60

export function useReadingTimer() {
  const elapsedSeconds = ref(0)
  const running = ref(false)
  const startPage = ref(0)
  let interval: number | undefined
  let startedAt = 0
  let accumulatedMs = 0

  const formatted = computed(() => {
    const minutes = Math.floor(elapsedSeconds.value / SECONDS_PER_MINUTE)
    const seconds = elapsedSeconds.value % SECONDS_PER_MINUTE
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  })

  const elapsedMs = () => accumulatedMs + (running.value ? Date.now() - startedAt : 0)

  const syncElapsedSeconds = () => {
    elapsedSeconds.value = Math.floor(elapsedMs() / TICK_MS)
  }

  const stop = () => {
    if (!running.value) return
    accumulatedMs = elapsedMs()
    window.clearInterval(interval)
    interval = undefined
    running.value = false
    syncElapsedSeconds()
  }

  const start = () => {
    if (running.value) return
    startedAt = Date.now()
    running.value = true
    interval = window.setInterval(syncElapsedSeconds, TICK_MS)
  }

  const pause = () => stop()

  const reset = (page: number) => {
    stop()
    accumulatedMs = 0
    elapsedSeconds.value = 0
    startPage.value = page
  }

  if (getCurrentScope()) onScopeDispose(stop)

  return { elapsedSeconds, running, startPage, formatted, start, pause, stop, reset }
}
