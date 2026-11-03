<script setup lang="ts">
import { ref } from 'vue'
import { api, getApiErrorMessage } from '@/services/api'
import { useFieldErrors, isValidEmail } from '@/composables/useFieldErrors'
import FieldError from '@/components/FieldError.vue'
import AuthShell from '@/components/layout/AuthShell.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotRunning from '@/assets/images/mascote-4.png'

const email = ref('')
const loading = ref(false)
const errorMessage = ref('')
const sent = ref(false)
const fieldErrors = useFieldErrors<'email'>({ email: 'E-mail' })

const handleForgotPassword = async () => {
  errorMessage.value = ''
  fieldErrors.clear()

  if (!email.value.trim()) {
    fieldErrors.set('email', 'Informe o e-mail da sua conta.')
  } else if (!isValidEmail(email.value)) {
    fieldErrors.set('email', 'Digite um e-mail válido, como nome@exemplo.com.')
  }

  if (fieldErrors.hasAny()) {
    fieldErrors.announce()
    return
  }

  loading.value = true
  try {
    await api.post('/auth/forgot-password', { email: email.value.trim() })
    sent.value = true
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Erro ao enviar o link de redefinição.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell
    :mascot="mascotRunning"
    heading="Recuperar acesso"
    text="Enviaremos um link para redefinir sua senha."
    title="Esqueceu a senha?"
    subtitle="Digite seu e-mail para receber o link de redefinição."
  >
    <div v-if="sent" role="status" class="card-muted px-5 py-6 text-center">
      <span class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <AppIcon name="mail" class="h-6 w-6" />
      </span>
      <p class="mb-2 text-base font-bold text-gold">Verifique seu e-mail</p>
      <p class="text-sm leading-relaxed text-fg-muted">
        Se <strong class="text-fg">{{ email }}</strong> estiver cadastrado, enviamos um link para redefinir a senha. O link vale por 1 hora.
      </p>
      <button type="button" class="btn btn-ghost btn-sm mt-4" @click="sent = false">Usar outro e-mail</button>
    </div>

    <form v-else class="space-y-6" novalidate @submit.prevent="handleForgotPassword">
      <p v-if="errorMessage" role="alert" class="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
        {{ errorMessage }}
      </p>

      <div>
        <label for="email" class="label">E-mail</label>
        <div class="relative">
          <span class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-fg-muted">
            <AppIcon name="mail" />
          </span>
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
            class="pl-12"
            @input="fieldErrors.clear('email')"
          />
        </div>
        <FieldError id="email-error" :message="fieldErrors.errors.email" />
      </div>

      <button type="submit" :disabled="loading" class="btn btn-primary w-full py-3.5">
        {{ loading ? 'Enviando...' : 'Enviar link' }}
      </button>
    </form>

    <div class="mt-8 text-center">
      <RouterLink to="/login" class="text-sm font-bold text-primary hover:underline">Voltar ao login</RouterLink>
    </div>
  </AuthShell>
</template>
