<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import SegmentedControl, { type SegmentOption } from './SegmentedControl.vue'
import { FONT_OPTIONS, THEME_OPTIONS, fontScale, isDark, setFontScale, setTheme, theme } from '../../lib/preferences'

defineOptions({ name: 'QuickPreferences' })

withDefaults(
  defineProps<{
    placement?: 'top' | 'bottom'
    align?: 'left' | 'right'
    variant?: 'icon' | 'row'
  }>(),
  { placement: 'bottom', align: 'right', variant: 'icon' },
)

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const themeOptions: SegmentOption[] = THEME_OPTIONS.map((option) => ({
  value: option.value,
  label: option.label,
  description: option.description,
  icon: option.value === 'light' ? 'sun' : option.value === 'dark' ? 'moon' : 'monitor',
}))

const fontOptions: SegmentOption[] = FONT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))

const currentThemeLabel = computed(() => THEME_OPTIONS.find((option) => option.value === theme.value)?.label ?? '')

const onDocumentClick = (event: MouseEvent) => {
  if (!open.value) return
  if (rootRef.value && !rootRef.value.contains(event.target as Node)) open.value = false
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && open.value) {
    open.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="rootRef" class="relative">
    <button
      v-if="variant === 'icon'"
      type="button"
      class="icon-btn text-fg-muted hover:text-primary"
      :aria-expanded="open"
      aria-haspopup="dialog"
      aria-label="Aparência: tema e tamanho da fonte"
      title="Aparência"
      @click="open = !open"
    >
      <AppIcon :name="isDark ? 'moon' : 'sun'" />
    </button>
    <button
      v-else
      type="button"
      class="flex w-full cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 text-left text-sm font-medium text-fg-muted transition hover:bg-primary/10 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="open = !open"
    >
      <AppIcon :name="isDark ? 'moon' : 'sun'" class="h-5 w-5" />
      <span class="flex-1">Aparência</span>
      <span class="text-xs font-semibold text-fg-subtle">{{ currentThemeLabel }}</span>
    </button>

    <Transition name="pop">
      <div
        v-if="open"
        role="dialog"
        aria-label="Preferências de aparência"
        class="absolute z-[60] w-72 rounded-2xl border border-border bg-surface p-4 shadow-pop"
        :class="[placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2', align === 'right' ? 'right-0' : 'left-0']"
      >
        <div class="space-y-4">
          <div class="space-y-2">
            <p class="section-title">Tema</p>
            <SegmentedControl
              :model-value="theme"
              :options="themeOptions"
              label="Tema da interface"
              size="sm"
              @update:model-value="(value) => setTheme(value as 'light' | 'dark' | 'system')"
            />
          </div>
          <div class="space-y-2">
            <p class="section-title">Tamanho da fonte</p>
            <SegmentedControl
              :model-value="fontScale"
              :options="fontOptions"
              label="Tamanho da fonte"
              size="sm"
              @update:model-value="(value) => setFontScale(value as 'small' | 'medium' | 'large')"
            />
          </div>
          <p class="text-[11px] font-medium leading-relaxed text-fg-muted">
            Suas preferências ficam salvas neste dispositivo e valem para todas as telas.
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>
