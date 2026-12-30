<script setup lang="ts">
import { isServerWaking } from '../services/serverWake'
</script>

<template>
  <Transition name="pop">
    <div
      v-if="isServerWaking"
      role="status"
      class="fixed left-1/2 top-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border border-border bg-ink px-4 py-3 text-ink-fg shadow-pop"
    >
      <span class="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true"></span>
      <p class="flex-1 text-sm font-medium leading-snug">O servidor está acordando. Isso pode levar até um minuto.</p>
    </div>
  </Transition>
</template>
