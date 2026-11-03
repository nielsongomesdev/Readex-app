<script setup lang="ts">
defineOptions({ name: 'ToggleSwitch' })

defineProps<{
  modelValue: boolean
  label: string
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label"
    :disabled="disabled"
    class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60"
    :class="modelValue ? 'bg-accent' : 'bg-surface-3'"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span
      class="h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-smooth"
      :class="modelValue ? 'translate-x-5' : 'translate-x-0'"
    ></span>
  </button>
</template>
