<script setup lang="ts">
import AppIcon from './AppIcon.vue'

defineOptions({ name: 'PageHeader' })

withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    eyebrow?: string
    back?: string
    compact?: boolean
  }>(),
  { subtitle: '', eyebrow: '', back: '', compact: false },
)
</script>

<template>
  <header class="flex items-start justify-between gap-4" :class="compact ? 'mb-4' : 'mb-6 border-b border-border pb-4'">
    <div class="flex min-w-0 items-center gap-2">
      <RouterLink v-if="back" :to="back" class="icon-btn -ml-2 text-fg" aria-label="Voltar">
        <AppIcon name="arrow-left" />
      </RouterLink>
      <div class="min-w-0">
        <p v-if="eyebrow" class="section-title mb-1">{{ eyebrow }}</p>
        <h1 class="truncate text-2xl font-bold leading-tight text-fg md:text-3xl">{{ title }}</h1>
        <p v-if="subtitle" class="mt-1 text-sm font-medium text-fg-muted">{{ subtitle }}</p>
      </div>
    </div>
    <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
