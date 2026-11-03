<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { getApiErrorMessage } from '@/services/api'
import { login } from '@/store/userStore'
import { useGoogleSignIn } from '@/composables/useGoogleSignIn'
import { useFieldErrors, isValidEmail } from '@/composables/useFieldErrors'
import FieldError from '@/components/FieldError.vue'
import AuthShell from '@/components/layout/AuthShell.vue'
import GoogleButton from '@/components/ui/GoogleButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotWelcome from '@/assets/images/mascote-2.png'

const router = useRouter()
const route = useRoute()
const fieldErrors = useFieldErrors<'email' | 'password'>({ email: 'E-mail', password: 'Senha' })
const email = ref('')
const password = ref('')
const rememberMe = ref(true)
const showPassword = ref(false)
const loading = ref(false)
const errorMessage = ref('')

const infoMessage = computed(() => {
  if (route.query.expired === '1') return 'Sua sessão expirou. Entre novamente para continuar.'
  if (route.query.reset === '1') return 'Senha redefinida com sucesso. Entre com a nova senha.'
  if (route.query.registered === '1') return 'Conta criada com sucesso! Entre para começar.'
  return ''
})

const { googleAvailable, googleLoading, googleError, signInWithGoogle } = useGoogleSignIn()

const validate = (): boolean => {
  fieldErrors.clear()

  if (!email.value.trim()) {
    fieldErrors.set('email', 'Informe seu e-mail.')
  } else if (!isValidEmail(email.value)) {
    fieldErrors.set('email', 'Digite um e-mail válido, como nome@exemplo.com.')
  }

  if (!password.value) {
    fieldErrors.set('password', 'Informe sua senha.')
  }

  if (fieldErrors.hasAny()) {
    fieldErrors.announce()
    return false
  }
  return true
}

const handleLogin = async () => {
  errorMessage.value = ''
  if (!validate()) return

  loading.value = true

  try {
    await login({ email: email.value.trim(), password: password.value, remember: rememberMe.value })
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
    router.push(redirect.startsWith('/') ? redirect : '/dashboard')
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Erro ao fazer login. Tente novamente.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell
    :mascot="mascotWelcome"
    heading="Bem-vindo de volta!"
    text="Acesse sua conta e continue sua jornada de leitura."
    title="Entrar na sua conta"
    subtitle="Bom ter você de volta."
    greet
  >
    <form class="space-y-5" novalidate @submit.prevent="handleLogin">
      <p v-if="infoMessage" role="status" class="rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-medium text-gold">
        {{ infoMessage }}
      </p>

      <p v-if="errorMessage" role="alert" class="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
        {{ errorMessage }}
      </p>

      <div>
        <label for="email" class="label">E-mail</label>
        <input
          id="email"
          v-model="email"
          type="email"
          placeholder="nome@exemplo.com"
          required
          autocomplete="email"
          :disabled="loading"
          :aria-invalid="fieldErrors.has('email')"
          :aria-describedby="fieldErrors.describedBy('email')"
          :class="fieldErrors.inputClass('email')"
          @input="fieldErrors.clear('email')"
        />
        <FieldError id="email-error" :message="fieldErrors.errors.email" />
      </div>

      <div>
        <label for="password" class="label">Senha</label>
        <div class="relative">
          <input
            id="password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Sua senha"
            required
            autocomplete="current-password"
            :disabled="loading"
            :aria-invalid="fieldErrors.has('password')"
            :aria-describedby="fieldErrors.describedBy('password')"
            :class="fieldErrors.inputClass('password')"
            class="pr-12"
            @input="fieldErrors.clear('password')"
          />
          <button
            type="button"
            :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
            :aria-pressed="showPassword"
            class="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-fg-muted transition hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            @click="showPassword = !showPassword"
          >
            <AppIcon :name="showPassword ? 'eye-off' : 'eye'" />
          </button>
        </div>
        <FieldError id="password-error" :message="fieldErrors.errors.password" />
      </div>

      <div class="flex items-center justify-between gap-3 text-sm">
        <label class="flex cursor-pointer select-none items-center gap-2 font-medium text-fg-muted">
          <input v-model="rememberMe" type="checkbox" class="h-4 w-4 rounded border-border bg-surface text-primary focus:ring-ring" />
          Manter conectado
        </label>
        <RouterLink to="/forgot-password" class="font-bold text-primary hover:underline">Esqueci a senha</RouterLink>
      </div>

      <button type="submit" :disabled="loading" class="btn btn-primary mt-2 w-full py-3.5">
        {{ loading ? 'Entrando...' : 'Entrar' }}
      </button>
    </form>

    <template v-if="googleAvailable">
      <div class="my-6 flex items-center gap-4">
        <div class="divider flex-1"></div>
        <span class="select-none text-xs font-semibold uppercase text-fg-muted">Ou</span>
        <div class="divider flex-1"></div>
      </div>
      <GoogleButton :loading="googleLoading" :error="googleError" @click="signInWithGoogle" />
    </template>

    <p class="mt-8 select-none text-center text-sm text-fg-muted">
      Não tem uma conta?
      <RouterLink to="/cadastro" class="font-bold text-primary hover:underline">Cadastre-se</RouterLink>
    </p>
  </AuthShell>
</template>
