<script setup lang="ts">
import MascotImage from './MascotImage.vue'

defineOptions({ name: 'EmptyState' })

withDefaults(
  defineProps<{
    title: string
    description?: string
    image?: string
    compact?: boolean
    dashed?: boolean
  }>(),
  { description: '', image: '', compact: false, dashed: true },
)
</script>

<template>
  <div
    class="flex flex-col items-center justify-center text-center"
    :class="[
      dashed ? 'rounded-2xl border-2 border-dashed border-border bg-surface-2/40' : '',
      compact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10',
    ]"
  >
    <MascotImage v-if="image" :src="image" :size-class="compact ? 'w-16 h-16' : 'w-24 h-24'" />
    <div class="space-y-1">
      <p class="text-sm font-bold text-fg">{{ title }}</p>
      <p v-if="description" class="mx-auto max-w-sm text-xs font-medium leading-relaxed text-fg-muted">{{ description }}</p>
    </div>
    <div v-if="$slots.default" class="mt-2 flex flex-wrap items-center justify-center gap-2">
      <slot />
    </div>
  </div>
</template>
