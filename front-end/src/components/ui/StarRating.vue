<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from './AppIcon.vue'

defineOptions({ name: 'StarRating' })

const props = withDefaults(
  defineProps<{
    modelValue: number
    max?: number
    readonly?: boolean
    size?: 'xs' | 'sm' | 'md' | 'lg'
    showValue?: boolean
    label?: string
  }>(),
  { max: 5, readonly: false, size: 'sm', showValue: false, label: 'Avaliação' },
)

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

const hovered = ref(0)

const sizeClass = computed(() => {
  if (props.size === 'xs') return 'h-3 w-3'
  if (props.size === 'md') return 'h-5 w-5'
  if (props.size === 'lg') return 'h-7 w-7'
  return 'h-4 w-4'
})

const displayValue = computed(() => hovered.value || props.modelValue)

const select = (value: number) => {
  if (props.readonly) return
  emit('update:modelValue', value)
}

const onKeydown = (event: KeyboardEvent) => {
  if (props.readonly) return
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault()
    emit('update:modelValue', Math.min(props.max, props.modelValue + 1))
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    event.preventDefault()
    emit('update:modelValue', Math.max(1, props.modelValue - 1))
  }
}
</script>

<template>
  <div
    v-if="readonly"
    class="inline-flex items-center gap-0.5"
    role="img"
    :aria-label="`${label}: ${modelValue} de ${max}`"
  >
    <AppIcon
      v-for="star in max"
      :key="star"
      :name="star <= Math.round(modelValue) ? 'star' : 'star-outline'"
      :class="[sizeClass, star <= Math.round(modelValue) ? 'text-accent' : 'text-fg-subtle/60']"
    />
    <span v-if="showValue" class="ml-1.5 text-xs font-bold text-fg">{{ modelValue }}</span>
  </div>
  <div
    v-else
    class="inline-flex items-center gap-1"
    role="radiogroup"
    :aria-label="label"
    @keydown="onKeydown"
    @mouseleave="hovered = 0"
  >
    <button
      v-for="star in max"
      :key="star"
      type="button"
      role="radio"
      :aria-checked="modelValue === star"
      :aria-label="`${star} ${star === 1 ? 'estrela' : 'estrelas'}`"
      :tabindex="modelValue === star || (modelValue === 0 && star === 1) ? 0 : -1"
      class="cursor-pointer rounded-md p-0.5 transition duration-150 ease-smooth hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      @click="select(star)"
      @mouseenter="hovered = star"
    >
      <AppIcon
        :name="star <= displayValue ? 'star' : 'star-outline'"
        :class="[sizeClass, star <= displayValue ? 'text-accent' : 'text-fg-subtle/70']"
      />
    </button>
    <span v-if="showValue" class="ml-2 text-lg font-bold text-fg">{{ modelValue }}/{{ max }}</span>
  </div>
</template>
