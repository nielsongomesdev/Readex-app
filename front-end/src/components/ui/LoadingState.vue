<script setup lang="ts">
defineOptions({ name: 'LoadingState' })

withDefaults(defineProps<{ label?: string; size?: 'sm' | 'md' | 'lg'; inline?: boolean }>(), {
  label: 'Carregando...',
  size: 'md',
  inline: false,
})

const sizes = { sm: 'h-4 w-4', md: 'h-6 w-6', lg: 'h-8 w-8' }
</script>

<template>
  <div
    role="status"
    class="flex items-center justify-center gap-3 text-fg-muted"
    :class="inline ? 'py-1' : 'flex-col py-10'"
  >
    <svg class="animate-spin text-primary" :class="sizes[size]" fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
    <span class="text-xs font-semibold">{{ label }}</span>
  </div>
</template>
