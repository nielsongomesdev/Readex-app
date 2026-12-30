<script setup lang="ts">
import { ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { installMode, promptInstall } from '@/services/appInstall'
import AppIcon, { type IconName } from '../ui/AppIcon.vue'
import AppModal from '../ui/AppModal.vue'

defineOptions({ name: 'InstallApp' })

const IOS_STEPS: { icon: IconName; text: string }[] = [
  { icon: 'upload', text: 'Toque em Compartilhar, o ícone do quadrado com a seta para cima, na barra do navegador.' },
  { icon: 'plus', text: 'Role as opções e toque em "Adicionar à Tela de Início".' },
  { icon: 'check', text: 'Confirme em "Adicionar". O Readex aparece junto dos seus outros apps.' },
]

const toast = useToast()
const showingIosSteps = ref(false)

const install = async () => {
  if (installMode.value === 'manual-ios') {
    showingIosSteps.value = true
    return
  }
  try {
    if (await promptInstall()) toast.success('Readex instalado neste aparelho.')
  } catch {
    toast.error('Não foi possível instalar agora. Tente de novo pelo menu do navegador.')
  }
}
</script>

<template>
  <button
    v-if="installMode !== 'unavailable'"
    type="button"
    class="flex w-full cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 text-left text-sm font-medium text-fg-muted transition hover:bg-primary/10 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    :aria-haspopup="installMode === 'manual-ios' ? 'dialog' : undefined"
    @click="install"
  >
    <AppIcon name="download" class="h-5 w-5" />
    Instalar app
  </button>

  <AppModal
    :open="showingIosSteps"
    title="Instalar o Readex"
    description="No iPhone e no iPad, a instalação é feita pelo próprio navegador."
    size="sm"
    @close="showingIosSteps = false"
  >
    <ol class="space-y-3">
      <li v-for="(step, index) in IOS_STEPS" :key="step.icon" class="flex items-start gap-3">
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-primary" aria-hidden="true">
          <AppIcon :name="step.icon" class="h-5 w-5" />
        </span>
        <p class="pt-1.5 text-sm leading-snug text-fg"><span class="font-bold">{{ index + 1 }}.</span> {{ step.text }}</p>
      </li>
    </ol>
  </AppModal>
</template>
