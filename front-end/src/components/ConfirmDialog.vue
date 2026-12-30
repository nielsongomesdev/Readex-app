<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useConfirm } from '../composables/useConfirm'
import MascotImage from './ui/MascotImage.vue'

defineOptions({ name: 'ConfirmDialog' })

const { state, accept, cancel } = useConfirm()

const dialogRef = ref<HTMLElement | null>(null)
const cancelRef = ref<HTMLButtonElement | null>(null)
const confirmRef = ref<HTMLButtonElement | null>(null)
let previouslyFocused: HTMLElement | null = null

watch(state, async (value, oldValue) => {
  if (value && !oldValue) {
    previouslyFocused = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    await nextTick()
    const target = value.tone === 'danger' ? cancelRef.value : confirmRef.value
    target?.focus()
  }
  if (!value && oldValue) {
    document.body.style.overflow = ''
    previouslyFocused?.focus?.()
    previouslyFocused = null
  }
})

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    cancel()
    return
  }
  if (event.key !== 'Tab' || !dialogRef.value) return

  const focusable = Array.from(
    dialogRef.value.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'),
  )
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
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
      <div v-if="state" class="fixed inset-0 z-[90] flex items-end justify-center p-4 sm:items-center sm:p-6" @keydown="onKeydown">
        <div class="absolute inset-0 bg-hero/60 backdrop-blur-[2px]" aria-hidden="true" @click="cancel"></div>

        <Transition name="pop" appear>
          <div
            ref="dialogRef"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-message"
            class="relative w-full max-w-sm rounded-3xl border border-border bg-surface px-6 pb-5 pt-6 text-center shadow-pop"
          >
            <div
              v-if="state.image"
              class="mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full"
              :class="state.tone === 'danger' ? 'bg-danger-soft' : 'bg-surface-2'"
            >
              <MascotImage :src="state.image" size-class="h-20 w-20" />
            </div>

            <h2 id="confirm-dialog-title" class="text-lg font-bold leading-snug text-fg">
              {{ state.title }}
            </h2>
            <p id="confirm-dialog-message" class="mt-2 text-sm font-medium leading-relaxed text-fg-muted">
              {{ state.message }}
            </p>

            <div class="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row">
              <button ref="cancelRef" type="button" class="btn btn-secondary flex-1" @click="cancel">
                {{ state.cancelLabel }}
              </button>
              <button
                ref="confirmRef"
                type="button"
                class="btn flex-1"
                :class="state.tone === 'danger' ? 'btn-danger' : 'btn-primary'"
                @click="accept"
              >
                {{ state.confirmLabel }}
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
