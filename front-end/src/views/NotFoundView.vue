<script setup lang="ts">
import { isAuthenticated } from '../store/userStore'
import MascotImage from '../components/ui/MascotImage.vue'
import mascot from '../assets/images/mascote-4.png'

const home = isAuthenticated() ? '/dashboard' : '/'
</script>

<template>
  <main class="flex min-h-dvh flex-col items-center justify-center bg-bg px-6 text-center text-fg">
    <MascotImage :src="mascot" size-class="h-32 w-32" />
    <p class="section-title mt-6">Erro 404</p>
    <h1 class="mt-2 text-2xl font-bold md:text-3xl">Esta página não existe.</h1>
    <p class="mt-2 max-w-sm text-sm font-medium text-fg-muted">O endereço pode ter mudado ou o link estar incompleto.</p>
    <RouterLink :to="home" class="btn btn-primary mt-6">Voltar para o início</RouterLink>
  </main>
</template>
