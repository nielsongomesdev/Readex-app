<script setup lang="ts">
import MascotImage from '../components/ui/MascotImage.vue'
import QuickPreferences from '../components/ui/QuickPreferences.vue'
import AppIcon, { type IconName } from '../components/ui/AppIcon.vue'
import mascotLogo from '../assets/images/mascote-3.png'
import mascotHero from '../assets/images/mascote-5.png'

const highlights: { icon: IconName; title: string; text: string }[] = [
  { icon: 'book-open', title: 'Sua estante', text: 'Organize o que quer ler, está lendo e já concluiu.' },
  { icon: 'chart-bar', title: 'Progresso real', text: 'Páginas, metas mensais e evolução ao longo do tempo.' },
  { icon: 'sparkles', title: 'Readex AI', text: 'Perfil literário, recomendações e um assistente de leitura.' },
]
</script>

<template>
  <div class="relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-bg px-6 py-8 text-fg md:justify-center md:p-12">
    <div class="absolute right-4 top-4 md:right-8 md:top-8">
      <QuickPreferences placement="bottom" align="right" />
    </div>

    <div class="mb-6 flex select-none items-center justify-center gap-3 md:absolute md:left-12 md:top-8 md:mb-0">
      <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-surface shadow-card">
        <img :src="mascotLogo" alt="" class="h-8 w-8 object-contain" />
      </span>
      <span class="text-2xl font-bold tracking-wide text-primary">Readex</span>
    </div>

    <div class="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-8 md:flex-row md:gap-16 lg:gap-24">
      <div class="flex w-full max-w-[260px] justify-center sm:max-w-[320px] md:w-1/2 md:max-w-[440px]">
        <MascotImage :src="mascotHero" alt="Mascote do Readex lendo na estante" size-class="h-auto w-full" greet />
      </div>

      <div class="flex w-full flex-col items-center text-center md:w-1/2 md:items-start md:text-left">
        <p class="section-title mb-3">Leituras, metas, resenhas e IA</p>
        <h1 class="mb-4 max-w-xl text-3xl font-bold leading-tight text-gold sm:text-4xl md:text-5xl">
          Controle suas leituras em um só lugar.
        </h1>
        <p class="mb-8 max-w-md text-sm leading-relaxed text-fg-muted md:text-base">
          Acompanhe sua estante, registre o progresso, compartilhe resenhas e receba recomendações feitas para o seu perfil de leitura.
        </p>

        <div class="flex w-full max-w-xs flex-col gap-3 sm:max-w-sm sm:flex-row">
          <RouterLink to="/cadastro" class="btn btn-primary flex-1 py-3.5">Criar conta</RouterLink>
          <RouterLink to="/login" class="btn btn-secondary flex-1 py-3.5">Entrar</RouterLink>
        </div>

        <ul class="mt-10 grid w-full gap-3 sm:grid-cols-3 md:max-w-xl">
          <li
            v-for="(item, index) in highlights"
            :key="item.title"
            v-reveal="index"
            class="card flex flex-col gap-2 p-4 text-left"
          >
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <AppIcon :name="item.icon" class="h-5 w-5" />
            </span>
            <span class="text-sm font-bold text-fg">{{ item.title }}</span>
            <span class="text-xs leading-relaxed text-fg-muted">{{ item.text }}</span>
          </li>
        </ul>
      </div>
    </div>

    <footer class="mt-8 text-center text-xs font-medium text-fg-muted">
      <RouterLink to="/privacidade" class="inline-flex min-h-[44px] items-center font-semibold text-primary hover:underline">Política de Privacidade</RouterLink>
    </footer>
  </div>
</template>
