<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import QuickPreferences from '../ui/QuickPreferences.vue'
import FollowerNotices from './FollowerNotices.vue'
import mascotLogo from '../../assets/images/mascote-3.png'

defineOptions({ name: 'AppHeader' })

const emit = defineEmits<{ toggleSidebar: [] }>()
</script>

<template>
  <header class="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-border bg-surface/90 px-3 backdrop-blur-md">
    <div class="flex items-center gap-1">
      <button type="button" class="icon-btn text-fg" aria-label="Mais opções" @click="emit('toggleSidebar')">
        <AppIcon name="menu" />
      </button>
      <RouterLink to="/dashboard" class="flex items-center gap-2 rounded-lg px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <img :src="mascotLogo" alt="" class="h-7 w-7 object-contain" />
        <span class="text-base font-bold tracking-wide text-primary">Readex</span>
      </RouterLink>
    </div>

    <div class="flex items-center gap-1">
      <RouterLink to="/explorar" class="icon-btn text-fg-muted hover:text-primary" aria-label="Buscar livros">
        <AppIcon name="search" />
      </RouterLink>
      <FollowerNotices />
      <QuickPreferences placement="bottom" align="right" />
    </div>
  </header>
</template>
