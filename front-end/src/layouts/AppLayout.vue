<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Sidebar from '../components/layout/Sidebar.vue'
import Header from '../components/layout/Header.vue'
import AppIcon, { type IconName } from '../components/ui/AppIcon.vue'
import { useFocusTrap } from '../composables/useFocusTrap'
import { watchFollowerNotices } from '../services/followerNotices'

const route = useRoute()
const isSidebarOpen = ref(false)
const drawerRef = ref<HTMLElement | null>(null)

const closeSidebar = () => {
  isSidebarOpen.value = false
}

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value
}

watch(
  () => route.fullPath,
  () => {
    isSidebarOpen.value = false
  },
)

watch(isSidebarOpen, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})

const { onKeydown: onDrawerKeydown } = useFocusTrap(drawerRef, isSidebarOpen, closeSidebar)

let stopFollowerNotices = () => {}

onMounted(() => {
  stopFollowerNotices = watchFollowerNotices()
})

onBeforeUnmount(() => {
  stopFollowerNotices()
})

const mobileNavLinks: { name: string; path: string; icon: IconName }[] = [
  { name: 'Início', path: '/dashboard', icon: 'home' },
  { name: 'Estante', path: '/estante', icon: 'book-open' },
  { name: 'Explorar', path: '/explorar', icon: 'search' },
  { name: 'IA', path: '/ai', icon: 'sparkles' },
  { name: 'Perfil', path: '/perfil', icon: 'user' },
]
</script>

<template>
  <div class="relative flex min-h-dvh bg-bg text-fg">
    <Sidebar class="hidden lg:flex" />

    <Transition name="fade">
      <div
        v-if="isSidebarOpen"
        ref="drawerRef"
        class="fixed inset-0 z-50 lg:hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Menu de navegação"
        @keydown="onDrawerKeydown"
      >
        <div class="absolute inset-0 bg-hero/50 backdrop-blur-[2px]" aria-hidden="true" @click="closeSidebar"></div>
        <Transition name="drawer" appear>
          <Sidebar class="absolute left-0 top-0" :is-mobile="true" @close="closeSidebar" />
        </Transition>
      </div>
    </Transition>

    <div class="flex min-h-dvh min-w-0 flex-1 flex-col lg:pl-sidebar">
      <Header class="lg:hidden" @toggle-sidebar="toggleSidebar" />

      <main class="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 md:px-8 md:pt-8 lg:pb-10">
        <router-view v-slot="{ Component, route: childRoute }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="childRoute.path" />
          </Transition>
        </router-view>
      </main>
    </div>

    <nav
      class="safe-bottom fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch justify-around border-t border-border bg-surface/95 px-1 backdrop-blur-md lg:hidden"
      aria-label="Navegação inferior"
    >
      <RouterLink
        v-for="item in mobileNavLinks"
        :key="item.path"
        :to="item.path"
        class="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-fg-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        active-class="!text-primary"
      >
        <AppIcon :name="item.icon" class="h-5 w-5" />
        <span class="text-[10px] font-semibold tracking-wide">{{ item.name }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.drawer-enter-active,
.drawer-leave-active {
  transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}
.drawer-enter-from,
.drawer-leave-to {
  transform: translateX(-100%);
}
@media (prefers-reduced-motion: reduce) {
  .drawer-enter-active,
  .drawer-leave-active {
    transition: none;
  }
}
</style>
