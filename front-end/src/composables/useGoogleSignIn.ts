import { onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { api, getApiErrorMessage } from '../services/api'
import { loadUser, setSession } from '../store/userStore'
import { isGoogleAuthConfigured, preloadGoogleIdentity, requestGoogleAccessToken } from '../lib/googleAuth'
import { isSupabaseConfigured, signInWithGoogle as signInWithSupabaseGoogle } from '../lib/supabase'

export function useGoogleSignIn() {
  const router = useRouter()
  const route = useRoute()
  const googleLoading = ref(false)
  const googleError = ref('')
  const googleAvailable = isGoogleAuthConfigured || isSupabaseConfigured

  onMounted(preloadGoogleIdentity)

  const signInWithGoogle = async () => {
    googleError.value = ''

    if (!isGoogleAuthConfigured) {
      try {
        await signInWithSupabaseGoogle()
      } catch (error) {
        googleError.value = getApiErrorMessage(error, 'Não foi possível iniciar o login com Google.')
      }
      return
    }

    googleLoading.value = true
    try {
      const accessToken = await requestGoogleAccessToken()
      const res = await api.post('/auth/google', { access_token: accessToken })
      setSession(res.data.token, res.data.user)
      await loadUser()
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
      router.push(redirect.startsWith('/') ? redirect : '/dashboard')
    } catch (error) {
      googleError.value = getApiErrorMessage(error, 'Não foi possível entrar com Google.')
    } finally {
      googleLoading.value = false
    }
  }

  return { googleAvailable, googleLoading, googleError, signInWithGoogle }
}
