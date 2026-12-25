<script setup lang="ts">
import MascotImage from '../ui/MascotImage.vue'
import QuickPreferences from '../ui/QuickPreferences.vue'
import mascotLogo from '../../assets/images/mascote-3.png'

defineOptions({ name: 'AuthShell' })

withDefaults(
  defineProps<{
    mascot: string
    heading: string
    text: string
    title: string
    subtitle?: string
    greet?: boolean
  }>(),
  { subtitle: '', greet: false },
)
</script>

<template>
  <div class="relative flex min-h-dvh w-full flex-col bg-bg text-fg md:flex-row">
    <div class="absolute right-3 top-3 z-10 md:right-6 md:top-6">
      <QuickPreferences placement="bottom" align="right" />
    </div>

    <aside class="relative hidden min-h-dvh w-1/2 flex-col items-center justify-center bg-surface-2 p-16 text-center md:flex">
      <RouterLink to="/" class="absolute left-12 top-8 flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-surface shadow-card">
          <img :src="mascotLogo" alt="" class="h-7 w-7 object-contain" />
        </span>
        <span class="text-xl font-bold tracking-wide text-primary">Readex</span>
      </RouterLink>

      <MascotImage :src="mascot" size-class="w-full max-w-[280px] h-auto" :greet="greet" />
      <h2 class="mb-2 mt-6 text-3xl font-bold leading-tight text-gold md:text-4xl">{{ heading }}</h2>
      <p class="max-w-xs text-sm leading-relaxed text-fg-muted md:text-base">{{ text }}</p>
    </aside>

    <div class="flex w-full flex-col items-center justify-start px-6 pb-10 pt-8 md:w-1/2 md:justify-center md:p-16">
      <div class="mb-6 flex flex-col items-center md:hidden">
        <MascotImage :src="mascotLogo" size-class="h-20 w-20" />
        <span class="mt-1 text-2xl font-bold tracking-wide text-primary">Readex</span>
      </div>

      <div class="w-full max-w-md">
        <div class="mb-6 text-center">
          <h1 class="text-2xl font-bold text-gold sm:text-3xl">{{ title }}</h1>
          <p v-if="subtitle" class="mt-1 text-sm font-medium text-fg-muted">{{ subtitle }}</p>
        </div>
        <slot />
        <p class="mt-8 text-center text-xs font-medium text-fg-muted">
          <RouterLink to="/privacidade" class="inline-flex min-h-[44px] items-center font-semibold text-primary hover:underline">Política de Privacidade</RouterLink>
        </p>
      </div>
    </div>
  </div>
</template>
