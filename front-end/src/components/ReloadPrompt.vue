<script setup lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/vue'
import AppIcon from './ui/AppIcon.vue'

defineOptions({ name: 'ReloadPrompt' })

const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return
    window.setInterval(() => registration.update(), 60 * 60 * 1000)
  },
})

const close = () => {
  offlineReady.value = false
  needRefresh.value = false
}
</script>

<template>
  <Transition name="pop">
    <div
      v-if="offlineReady || needRefresh"
      role="status"
      class="fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom))] left-1/2 z-[80] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border border-border bg-ink px-4 py-3 text-ink-fg shadow-pop"
    >
      <p class="flex-1 text-balance text-sm font-medium leading-snug">
        <template v-if="needRefresh">Nova versão disponível.</template>
        <template v-else>Readex pronto para uso offline.</template>
      </p>
      <button v-if="needRefresh" type="button" class="btn btn-accent btn-sm" @click="updateServiceWorker(true)">Atualizar</button>
      <button
        type="button"
        class="shrink-0 rounded-lg p-1 opacity-70 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
        aria-label="Fechar aviso"
        @click="close"
      >
        <AppIcon name="close" class="h-4 w-4" />
      </button>
    </div>
  </Transition>
</template>
