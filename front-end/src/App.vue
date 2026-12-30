<script setup lang="ts">
import ToastHost from './components/ToastHost.vue'
import ReloadPrompt from './components/ReloadPrompt.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import ServerWakeNotice from './components/ServerWakeNotice.vue'
</script>

<template>
  <router-view v-slot="{ Component }">
    <Transition name="page" mode="out-in">
      <component :is="Component" />
    </Transition>
  </router-view>
  <ToastHost />
  <ReloadPrompt />
  <ServerWakeNotice />
  <ConfirmDialog />
</template>

<style scoped></style>
