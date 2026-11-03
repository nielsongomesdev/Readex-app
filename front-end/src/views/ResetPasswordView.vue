<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { api, getApiErrorMessage } from '@/services/api'
import { useFieldErrors, PASSWORD_MIN_LENGTH } from '@/composables/useFieldErrors'
import FieldError from '@/components/FieldError.vue'
import AuthShell from '@/components/layout/AuthShell.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotRunning from '@/assets/images/mascote-4.png'

const router = useRouter()
const route = useRoute()
const fieldErrors = useFieldErrors<'password' | 'confirmPassword'>({ password: 'Nova senha', confirmPassword: 'Confirmar senha' })
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const errorMessage = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))

const handleResetPassword = async () => {
  errorMessage.value = ''

  if (!token.value) {
    errorMessage.value = 'Link inválido. Solicite uma nova redefinição de senha.'
    return
  }

  fieldErrors.clear()

  if (!password.value) {
    fieldErrors.set('password', 'Crie uma nova senha.')
  } else if (password.value.length < PASSWORD_MIN_LENGTH) {
    fieldErrors.set('password', `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  }

  if (!confirmPassword.value) {
    fieldErrors.set('confirmPassword', 'Repita a nova senha para confirmar.')
  } else if (password.value && confirmPassword.value !== password.value) {
    fieldErrors.set('confirmPassword', 'As senhas não coincidem.')
  }

  if (fieldErrors.hasAny()) {
    fieldErrors.announce()
    return
  }

  loading.value = true
  try {
    await api.post('/auth/reset-password', { token: token.value, password: password.value })
    router.push({ path: '/login', query: { reset: '1' } })
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível redefinir a senha.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell
    :mascot="mascotRunning"
    heading="Redefinir senha"
    text="Crie uma senha forte e segura para proteger sua conta."
    title="Nova senha"
    subtitle="Crie uma nova senha para sua conta."
  >
    <form class="space-y-6" novalidate @submit.prevent="handleResetPassword">
      <p v-if="!token" role="alert" class="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
        Este link de redefinição é inválido.
        <RouterLink to="/forgot-password" class="font-bold underline">Solicite um novo link</RouterLink>.
      </p>

      <p v-else-if="errorMessage" role="alert" class="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
        {{ errorMessage }}
      </p>

      <div>
        <label for="password" class="label">Nova senha</label>
        <div class="relative">
          <span class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-fg-muted">
            <AppIcon name="lock" />
          </span>
          <input
            id="password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Mínimo de 8 caracteres"
            required
            autocomplete="new-password"
            :disabled="loading"
            :aria-invalid="fieldErrors.has('password')"
            :aria-describedby="fieldErrors.describedBy('password')"
            :class="fieldErrors.inputClass('password')"
            class="pl-12 pr-12"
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

      <div>
        <label for="confirmPassword" class="label">Confirme a senha</label>
        <div class="relative">
          <span class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-fg-muted">
            <AppIcon name="lock" />
          </span>
          <input
            id="confirmPassword"
            v-model="confirmPassword"
            :type="showConfirmPassword ? 'text' : 'password'"
            placeholder="Repita a nova senha"
            required
            autocomplete="new-password"
            :disabled="loading"
            :aria-invalid="fieldErrors.has('confirmPassword')"
            :aria-describedby="fieldErrors.describedBy('confirmPassword')"
            :class="fieldErrors.inputClass('confirmPassword')"
            class="pl-12 pr-12"
            @input="fieldErrors.clear('confirmPassword')"
          />
          <button
            type="button"
            :aria-label="showConfirmPassword ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'"
            :aria-pressed="showConfirmPassword"
            class="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-fg-muted transition hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            @click="showConfirmPassword = !showConfirmPassword"
          >
            <AppIcon :name="showConfirmPassword ? 'eye-off' : 'eye'" />
          </button>
        </div>
        <FieldError id="confirmPassword-error" :message="fieldErrors.errors.confirmPassword" />
      </div>

      <button type="submit" :disabled="loading || !token" class="btn btn-primary mt-2 w-full py-3.5">
        {{ loading ? 'Salvando...' : 'Redefinir senha' }}
      </button>
    </form>

    <div class="mt-8 text-center">
      <RouterLink to="/login" class="text-sm font-bold text-primary hover:underline">Cancelar</RouterLink>
    </div>
  </AuthShell>
</template>
