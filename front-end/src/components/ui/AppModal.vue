<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

defineOptions({ name: 'AppModal' })

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    size?: 'sm' | 'md' | 'lg'
    closeOnBackdrop?: boolean
    hideClose?: boolean
  }>(),
  { description: '', size: 'md', closeOnBackdrop: true, hideClose: false },
)

const emit = defineEmits<{ close: [] }>()

const panelRef = ref<HTMLElement | null>(null)
let previouslyFocused: HTMLElement | null = null
const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`
const descriptionId = `${titleId}-description`

const sizeClass = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
}

const focusables = () =>
  Array.from(
    panelRef.value?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? [],
  )

watch(
  () => props.open,
  async (open) => {
    if (open) {
      previouslyFocused = document.activeElement as HTMLElement | null
      document.body.style.overflow = 'hidden'
      await nextTick()
      const target = panelRef.value?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0] ?? panelRef.value
      target?.focus()
    } else {
      document.body.style.overflow = ''
      previouslyFocused?.focus?.()
      previouslyFocused = null
    }
  },
)

onBeforeUnmount(() => {
  document.body.style.overflow = ''
})

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  if (event.key !== 'Tab') return
  const items = focusables()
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
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6"
        @keydown="onKeydown"
      >
        <div class="absolute inset-0 bg-hero/60 backdrop-blur-[2px]" aria-hidden="true" @click="closeOnBackdrop && emit('close')"></div>
        <Transition name="pop" appear>
          <div
            ref="panelRef"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="titleId"
            :aria-describedby="description ? descriptionId : undefined"
            tabindex="-1"
            class="relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-border bg-surface shadow-pop focus:outline-none sm:rounded-3xl"
            :class="sizeClass[size]"
          >
            <div class="flex items-start justify-between gap-4 px-6 pt-6">
              <div class="min-w-0">
                <h2 :id="titleId" class="text-lg font-bold leading-snug text-fg">{{ title }}</h2>
                <p v-if="description" :id="descriptionId" class="mt-1 text-sm font-medium text-fg-muted">{{ description }}</p>
              </div>
              <button
                v-if="!hideClose"
                type="button"
                class="icon-btn -mr-2 -mt-2 text-fg-muted hover:text-fg"
                aria-label="Fechar"
                @click="emit('close')"
              >
                <AppIcon name="close" />
              </button>
            </div>
            <div class="flex-1 overflow-y-auto px-6 py-5">
              <slot />
            </div>
            <div v-if="$slots.footer" class="flex flex-col-reverse gap-2.5 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
