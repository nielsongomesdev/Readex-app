<script setup lang="ts">
import AppIcon, { type IconName } from './AppIcon.vue'

defineOptions({ name: 'SegmentedControl' })

export interface SegmentOption<T extends string = string> {
  value: T
  label: string
  icon?: IconName
  iconOnly?: boolean
  description?: string
}

withDefaults(
  defineProps<{
    modelValue: string
    options: SegmentOption[]
    label: string
    size?: 'sm' | 'md'
    full?: boolean
  }>(),
  { size: 'md', full: true },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <div
    class="inline-flex rounded-xl border border-border bg-surface-2 p-1"
    :class="full ? 'w-full' : ''"
    role="radiogroup"
    :aria-label="label"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="modelValue === option.value"
      :aria-label="option.iconOnly ? option.label : undefined"
      :title="option.description || option.label"
      class="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg font-semibold transition duration-150 ease-smooth focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :class="[
        size === 'sm' ? 'min-h-[36px] px-2 text-xs' : 'min-h-[40px] px-3 text-sm',
        modelValue === option.value ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
      ]"
      @click="emit('update:modelValue', option.value)"
    >
      <AppIcon v-if="option.icon" :name="option.icon" class="h-4 w-4" />
      <span v-if="!option.iconOnly">{{ option.label }}</span>
    </button>
  </div>
</template>
