<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ name: 'ProgressBar' })

const props = withDefaults(
  defineProps<{
    value: number
    size?: 'sm' | 'md'
    label?: string
    animated?: boolean
  }>(),
  { size: 'md', label: 'Progresso', animated: true },
)

const clamped = computed(() => Math.max(0, Math.min(100, Math.round(props.value || 0))))
</script>

<template>
  <div
    class="w-full overflow-hidden rounded-full bg-surface-3"
    :class="size === 'sm' ? 'h-1.5' : 'h-2'"
    role="progressbar"
    :aria-valuenow="clamped"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="label"
  >
    <div
      v-if="animated"
      v-grow
      class="h-full rounded-full bg-accent transition-[width] duration-500 ease-smooth"
      :style="{ width: clamped + '%' }"
    ></div>
    <div v-else class="h-full rounded-full bg-accent transition-[width] duration-500 ease-smooth" :style="{ width: clamped + '%' }"></div>
  </div>
</template>
