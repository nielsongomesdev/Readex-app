<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getSupabaseSession } from '@/lib/supabase'
import { api, getApiErrorMessage } from '@/services/api'
import { loadUser, setSession } from '@/store/userStore'
import LoadingState from '@/components/ui/LoadingState.vue'

const router = useRouter()
const errorMessage = ref('')

onMounted(async () => {
  try {
    const session = await getSupabaseSession()
    if (!session) {
      router.replace('/login')
      return
    }

    const res = await api.post('/auth/social', { access_token: session.access_token })
    setSession(res.data.token, res.data.user)
    await loadUser()
    router.replace('/dashboard')
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, 'Não foi possível concluir o login social.')
  }
})
</script>

<template>
  <div class="flex min-h-dvh items-center justify-center bg-bg px-6 text-fg">
    <div class="w-full max-w-sm text-center">
      <LoadingState v-if="!errorMessage" label="Validando login..." />
      <template v-else>
        <p role="alert" class="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          {{ errorMessage }}
        </p>
        <RouterLink to="/login" class="btn btn-ghost mt-4">Voltar ao login</RouterLink>
      </template>
    </div>
  </div>
</template>
