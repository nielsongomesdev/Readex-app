import { nextTick, watch, type Ref } from 'vue'

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusableElements(container: HTMLElement | null): HTMLElement[] {
  return Array.from(container?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [])
}

function wrapFocus(event: KeyboardEvent, container: HTMLElement | null) {
  const items = focusableElements(container)
  const first = items[0]
  const last = items[items.length - 1]
  if (!first || !last) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

export function useFocusTrap(container: Ref<HTMLElement | null>, isOpen: Ref<boolean>, close: () => void) {
  let previouslyFocused: HTMLElement | null = null

  watch(isOpen, async (open) => {
    if (!open) {
      previouslyFocused?.focus()
      previouslyFocused = null
      return
    }
    previouslyFocused = document.activeElement as HTMLElement | null
    await nextTick()
    focusableElements(container.value)[0]?.focus()
  })

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key === 'Tab') wrapFocus(event, container.value)
  }

  return { onKeydown }
}
