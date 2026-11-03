<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { resolveAvatar } from '../../lib/avatars'

defineOptions({ name: 'UserAvatar' })

const props = withDefaults(
  defineProps<{
    src?: string | null
    name: string
    sizeClass?: string
  }>(),
  { src: '', sizeClass: 'h-10 w-10' },
)

const failed = ref(false)
const resolvedSrc = computed(() => resolveAvatar(props.src))
watch(
  () => props.src,
  () => {
    failed.value = false
  },
)

const initials = computed(() => {
  const parts = props.name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase() || '?'
})
</script>

<template>
  <img
    v-if="resolvedSrc && !failed"
    :src="resolvedSrc"
    :alt="name"
    loading="lazy"
    decoding="async"
    class="shrink-0 rounded-full border border-border bg-surface-3 object-cover"
    :class="sizeClass"
    @error="failed = true"
  />
  <span
    v-else
    class="inline-flex shrink-0 select-none items-center justify-center rounded-full bg-hero text-xs font-bold uppercase text-hero-fg"
    :class="sizeClass"
    role="img"
    :aria-label="name"
  >
    {{ initials }}
  </span>
</template>
