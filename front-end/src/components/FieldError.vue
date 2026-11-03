<script setup lang="ts">
import AppIcon from './ui/AppIcon.vue'

defineOptions({ name: 'FieldError' })

defineProps<{
  id: string
  message?: string
}>()
</script>

<template>
  <p v-if="message" :id="id" role="alert" class="mt-1.5 flex items-start gap-1.5 text-xs font-semibold leading-snug text-danger">
    <AppIcon name="warning" class="mt-px h-3.5 w-3.5 shrink-0" />
    <span>{{ message }}</span>
  </p>
</template>
