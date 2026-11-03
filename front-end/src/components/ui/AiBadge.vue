<script setup lang="ts">
import AppIcon from './AppIcon.vue'

defineOptions({ name: 'AiBadge' })

withDefaults(defineProps<{ label?: string; tone?: 'default' | 'onDark' }>(), { label: 'Gerado por IA', tone: 'default' })
</script>

<template>
  <span
    class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
    :class="tone === 'onDark' ? 'bg-hero-fg/10 text-hero-fg' : 'bg-primary/10 text-primary'"
  >
    <AppIcon name="sparkles" class="h-3.5 w-3.5" />
    {{ label }}
  </span>
</template>
