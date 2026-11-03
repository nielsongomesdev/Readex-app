<script setup lang="ts">
import { ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

defineOptions({ name: 'BookCover' })

const props = withDefaults(
  defineProps<{
    src?: string | null
    title: string
    sizeClass?: string
    rounded?: string
    eager?: boolean
  }>(),
  { src: '', sizeClass: 'w-16 h-24', rounded: 'rounded-lg', eager: false },
)

const failed = ref(false)
watch(
  () => props.src,
  () => {
    failed.value = false
  },
)
</script>

<template>
  <img
    v-if="src && !failed"
    :src="src"
    :alt="`Capa de ${title}`"
    :loading="eager ? 'eager' : 'lazy'"
    decoding="async"
    class="shrink-0 border border-border bg-surface-3 object-cover shadow-sm"
    :class="[sizeClass, rounded]"
    @error="failed = true"
  />
  <div
    v-else
    class="flex shrink-0 flex-col items-center justify-center gap-1 border border-border bg-surface-3 p-1 text-center text-fg-muted"
    :class="[sizeClass, rounded]"
    role="img"
    :aria-label="`Sem capa para ${title}`"
  >
    <AppIcon name="book-open" class="h-5 w-5 opacity-60" />
    <span class="text-[8px] font-bold uppercase tracking-wide opacity-70">Sem capa</span>
  </div>
</template>
