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
const starButtons = ref<HTMLButtonElement[]>([])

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

const KEY_STEPS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }

const moveSelection = (step: number) => {
  const value = Math.min(props.max, Math.max(1, props.modelValue + step))
  emit('update:modelValue', value)
  starButtons.value[value - 1]?.focus()
}

const onKeydown = (event: KeyboardEvent) => {
  const step = KEY_STEPS[event.key]
  if (props.readonly || !step) return
  event.preventDefault()
  moveSelection(step)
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
      ref="starButtons"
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
