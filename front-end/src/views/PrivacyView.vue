<script setup lang="ts">
import { isAuthenticated } from '../store/userStore'
import AppIcon from '../components/ui/AppIcon.vue'
import QuickPreferences from '../components/ui/QuickPreferences.vue'
import mascotLogo from '../assets/images/mascote-3.png'
import {
  PRIVACY_CONTACT_EMAIL,
  PRIVACY_CONTROLLER,
  PRIVACY_POLICY_UPDATED_AT,
  privacyPolicySections,
} from '../content/privacyPolicy'

const home = isAuthenticated() ? '/dashboard' : '/'
const contactHref = `mailto:${PRIVACY_CONTACT_EMAIL}`
</script>

<template>
  <div class="min-h-dvh bg-bg text-fg">
    <header class="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-6 py-5">
      <RouterLink :to="home" class="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-surface shadow-card">
          <img :src="mascotLogo" alt="" class="h-7 w-7 object-contain" />
        </span>
        <span class="text-xl font-bold tracking-wide text-primary">Readex</span>
      </RouterLink>
      <QuickPreferences placement="bottom" align="right" />
    </header>

    <main class="mx-auto w-full max-w-3xl px-6 pb-16">
      <p class="section-title">Privacidade</p>
      <h1 class="mt-2 text-3xl font-bold leading-tight text-gold md:text-4xl">Política de Privacidade</h1>
      <p class="mt-2 text-sm font-medium text-fg-muted">Última atualização: {{ PRIVACY_POLICY_UPDATED_AT }}</p>
      <p class="mt-6 text-base leading-relaxed text-fg">
        O Readex é um app de controle de leituras mantido por {{ PRIVACY_CONTROLLER }}, responsável pelo tratamento dos dados
        descritos aqui. Esta página explica, em linguagem direta, quais dados o app usa, para quê e como você pode
        controlá-los.
      </p>

      <nav class="card mt-8 p-5" aria-labelledby="summary-title">
        <h2 id="summary-title" class="section-title">Nesta página</h2>
        <ol class="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          <li v-for="section in privacyPolicySections" :key="section.id">
            <a :href="`#${section.id}`" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {{ section.title }}
            </a>
          </li>
          <li>
            <a href="#contato" class="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Contato
            </a>
          </li>
        </ol>
      </nav>

      <section
        v-for="section in privacyPolicySections"
        :id="section.id"
        :key="section.id"
        class="mt-10"
        :aria-labelledby="`${section.id}-title`"
      >
        <h2 :id="`${section.id}-title`" class="text-xl font-bold text-fg">{{ section.title }}</h2>
        <p v-for="paragraph in section.paragraphs" :key="paragraph" class="mt-3 text-base leading-relaxed text-fg-muted">
          {{ paragraph }}
        </p>
        <dl v-if="section.items" class="card mt-4 divide-y divide-border">
          <div v-for="item in section.items" :key="item.term" class="grid gap-1 p-4 sm:grid-cols-[11rem_1fr] sm:gap-4">
            <dt class="text-sm font-bold text-fg">{{ item.term }}</dt>
            <dd class="text-sm leading-relaxed text-fg-muted">{{ item.detail }}</dd>
          </div>
        </dl>
      </section>

      <section id="contato" class="mt-10" aria-labelledby="contato-title">
        <h2 id="contato-title" class="text-xl font-bold text-fg">Contato</h2>
        <p class="mt-3 text-base leading-relaxed text-fg-muted">
          Para exercer seus direitos ou tirar dúvidas sobre esta política, escreva para
          <a :href="contactHref" class="font-bold text-primary hover:underline">{{ PRIVACY_CONTACT_EMAIL }}</a>.
        </p>
      </section>

      <RouterLink :to="home" class="btn btn-secondary mt-10">
        <AppIcon name="arrow-left" class="h-4 w-4" />
        Voltar
      </RouterLink>
    </main>
  </div>
</template>
