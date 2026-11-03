<script setup lang="ts">
defineOptions({ name: 'MascotImage' })

withDefaults(
  defineProps<{
    src: string
    alt?: string
    sizeClass?: string
    greet?: boolean
  }>(),
  { alt: '', sizeClass: 'h-20 w-20', greet: false },
)
</script>

<template>
  <img
    :src="src"
    :alt="alt"
    :aria-hidden="alt ? undefined : 'true'"
    decoding="async"
    class="shrink-0 select-none object-contain drop-shadow-sm"
    :class="[sizeClass, greet ? 'mascot-greet' : '']"
  />
</template>
