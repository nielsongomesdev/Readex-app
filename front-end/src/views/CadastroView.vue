<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, getApiErrorMessage } from '@/services/api'
import { useGoogleSignIn } from '@/composables/useGoogleSignIn'
import { useFieldErrors, isValidEmail, PASSWORD_MIN_LENGTH } from '@/composables/useFieldErrors'
import { useToast } from '@/composables/useToast'
import FieldError from '@/components/FieldError.vue'
import AuthShell from '@/components/layout/AuthShell.vue'
import GoogleButton from '@/components/ui/GoogleButton.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import mascotHappy from '@/assets/images/mascote-1.png'

const router = useRouter()
const toast = useToast()

type RegisterField = 'firstName' | 'lastName' | 'email' | 'password' | 'confirmPassword'
const fieldErrors = useFieldErrors<RegisterField>({
  firstName: 'Primeiro nome',
  lastName: 'Último nome',
  email: 'E-mail',
  password: 'Senha',
  confirmPassword: 'Confirmar senha',
})

const { googleAvailable, googleLoading, googleError, signInWithGoogle } = useGoogleSignIn()

const firstName = ref('')
const lastName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const errorMessage = ref('')

const validate = (): boolean => {
  fieldErrors.clear()

  if (!firstName.value.trim()) fieldErrors.set('firstName', 'Informe seu primeiro nome.')
  if (!lastName.value.trim()) fieldErrors.set('lastName', 'Informe seu último nome.')

  if (!email.value.trim()) {
    fieldErrors.set('email', 'Informe seu e-mail.')
  } else if (!isValidEmail(email.value)) {
    fieldErrors.set('email', 'Digite um e-mail válido, como nome@exemplo.com.')
  }

  if (!password.value) {
    fieldErrors.set('password', 'Crie uma senha.')
  } else if (password.value.length < PASSWORD_MIN_LENGTH) {
    fieldErrors.set('password', `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  }

  if (!confirmPassword.value) {
    fieldErrors.set('confirmPassword', 'Repita a senha para confirmar.')
  } else if (password.value && confirmPassword.value !== password.value) {
    fieldErrors.set('confirmPassword', 'As senhas não coincidem.')
  }

  if (fieldErrors.hasAny()) {
    fieldErrors.announce()
    return false
  }
  return true
}

const handleRegister = async () => {
  errorMessage.value = ''
  if (!validate()) return

  loading.value = true

  try {
    await api.post('/users', {
      name: `${firstName.value} ${lastName.value}`.trim(),
      email: email.value.trim(),
      password: password.value,
    })

    toast.success('Conta criada com sucesso! Entre para começar.')
    router.push({ path: '/login', query: { registered: '1' } })
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Erro ao criar conta. Tente novamente.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell
    :mascot="mascotHappy"
    heading="Crie sua conta"
    text="Comece a organizar suas leituras hoje mesmo."
    title="Criar nova conta"
    subtitle="Leva menos de um minuto."
  >
    <form class="space-y-4" novalidate @submit.prevent="handleRegister">
      <p v-if="errorMessage" role="alert" class="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
        {{ errorMessage }}
      </p>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label for="firstName" class="label">Primeiro nome</label>
          <input
            id="firstName"
            v-model="firstName"
            type="text"
            placeholder="Primeiro nome"
            required
            autocomplete="given-name"
            :disabled="loading"
            :aria-invalid="fieldErrors.has('firstName')"
            :aria-describedby="fieldErrors.describedBy('firstName')"
            :class="fieldErrors.inputClass('firstName')"
            @input="fieldErrors.clear('firstName')"
          />
          <FieldError id="firstName-error" :message="fieldErrors.errors.firstName" />
        </div>
        <div>
          <label for="lastName" class="label">Último nome</label>
          <input
            id="lastName"
            v-model="lastName"
            type="text"
            placeholder="Último nome"
            required
            autocomplete="family-name"
            :disabled="loading"
            :aria-invalid="fieldErrors.has('lastName')"
            :aria-describedby="fieldErrors.describedBy('lastName')"
            :class="fieldErrors.inputClass('lastName')"
            @input="fieldErrors.clear('lastName')"
          />
          <FieldError id="lastName-error" :message="fieldErrors.errors.lastName" />
        </div>
      </div>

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
            placeholder="Mínimo de 8 caracteres"
            required
            autocomplete="new-password"
            :disabled="loading"
            :aria-invalid="fieldErrors.has('password')"
            :aria-describedby="fieldErrors.describedBy('password')"
            :class="fieldErrors.inputClass('password')"
            class="pr-12"
            @input="fieldErrors.clear('password')"
          />
          <button
            type="button"
            :disabled="loading"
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
        <label for="confirmPassword" class="label">Confirmar senha</label>
        <div class="relative">
          <input
            id="confirmPassword"
            v-model="confirmPassword"
            :type="showConfirmPassword ? 'text' : 'password'"
            placeholder="Repita a senha"
            required
            autocomplete="new-password"
            :disabled="loading"
            :aria-invalid="fieldErrors.has('confirmPassword')"
            :aria-describedby="fieldErrors.describedBy('confirmPassword')"
            :class="fieldErrors.inputClass('confirmPassword')"
            class="pr-12"
            @input="fieldErrors.clear('confirmPassword')"
          />
          <button
            type="button"
            :disabled="loading"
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

      <p class="text-xs font-medium text-fg-muted">Use pelo menos {{ PASSWORD_MIN_LENGTH }} caracteres na senha.</p>

      <button type="submit" :disabled="loading" class="btn btn-primary mt-2 w-full py-3.5">
        {{ loading ? 'Criando conta...' : 'Criar conta' }}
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

    <p class="mt-6 select-none text-center text-sm text-fg-muted">
      Já tem uma conta?
      <RouterLink to="/login" class="font-bold text-primary hover:underline">Entrar</RouterLink>
    </p>
  </AuthShell>
</template>
