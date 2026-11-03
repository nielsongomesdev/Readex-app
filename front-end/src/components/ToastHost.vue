<script setup lang="ts">
import { useToast } from '../composables/useToast'
import AppIcon from './ui/AppIcon.vue'
import MascotImage from './ui/MascotImage.vue'

defineOptions({ name: 'ToastHost' })

const { toasts, dismiss } = useToast()

const kindClasses: Record<string, string> = {
  success: 'bg-ink text-ink-fg border-transparent',
  error: 'bg-danger text-danger-fg border-transparent',
  info: 'bg-surface text-fg border-border',
  mascot: 'bg-surface text-fg border-border',
}
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 top-4 z-[70] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6"
    aria-live="polite"
    aria-atomic="false"
  >
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        :role="toast.kind === 'error' ? 'alert' : 'status'"
        class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-pop"
        :class="kindClasses[toast.kind]"
      >
        <MascotImage v-if="toast.image" :src="toast.image" size-class="h-12 w-12 -my-1" />
        <AppIcon v-else-if="toast.kind === 'success'" name="check-circle" class="mt-0.5 h-5 w-5 text-accent" />
        <AppIcon v-else-if="toast.kind === 'error'" name="warning" class="mt-0.5 h-5 w-5" />
        <AppIcon v-else name="info" class="mt-0.5 h-5 w-5 text-primary" />
        <div class="min-w-0 flex-1 leading-snug">
          <p v-if="toast.title" class="mb-0.5 text-xs font-bold uppercase tracking-wider text-primary">{{ toast.title }}</p>
          <p>{{ toast.message }}</p>
        </div>
        <button
          type="button"
          class="shrink-0 rounded-lg p-1 opacity-70 transition hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
          aria-label="Fechar aviso"
          @click="dismiss(toast.id)"
        >
          <AppIcon name="close" class="h-4 w-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: none;
  }
}
</style>
