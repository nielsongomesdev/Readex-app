import { computed, ref } from 'vue'

export function useReadingTimer() {
  const elapsedSeconds = ref(0)
  const running = ref(false)
  const startPage = ref(0)
  let interval: number | undefined

  const formatted = computed(() => {
    const minutes = Math.floor(elapsedSeconds.value / 60)
    const seconds = elapsedSeconds.value % 60
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  })

  const stop = () => {
    window.clearInterval(interval)
    interval = undefined
    running.value = false
  }

  const start = () => {
    if (running.value) return
    running.value = true
    interval = window.setInterval(() => {
      elapsedSeconds.value += 1
    }, 1000)
  }

  const pause = () => stop()

  const reset = (page: number) => {
    stop()
    elapsedSeconds.value = 0
    startPage.value = page
  }

  return { elapsedSeconds, running, startPage, formatted, start, pause, stop, reset }
}
