import { computed, ref } from 'vue'

export const COLD_START_TIMEOUT_MS = 90_000
export const WAKING_NOTICE_DELAY_MS = 6_000
export const IDLE_BEFORE_SLEEP_MS = 14 * 60 * 1000

let lastResponseAt = 0
const slowRequests = ref(0)

export const isServerWaking = computed(() => slowRequests.value > 0)

export function serverMayBeAsleep(): boolean {
  return Date.now() - lastResponseAt > IDLE_BEFORE_SLEEP_MS
}

export function markServerAwake() {
  lastResponseAt = Date.now()
}

export function watchSlowRequest(): () => void {
  let counted = false
  const timer = window.setTimeout(() => {
    counted = true
    slowRequests.value += 1
  }, WAKING_NOTICE_DELAY_MS)

  return () => {
    window.clearTimeout(timer)
    if (counted) slowRequests.value -= 1
    counted = false
  }
}
