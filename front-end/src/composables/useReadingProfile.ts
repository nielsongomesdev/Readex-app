import { computed, ref } from 'vue'
import { aiApi, type ReadingProfile } from '@/services/ai'
import { getApiErrorMessage } from '@/services/api'

export function useReadingProfile() {
  const data = ref<ReadingProfile | null>(null)
  const loading = ref(false)
  const errorMessage = ref('')
  const loaded = ref(false)

  const isInsufficient = computed(() => data.value?.status === 'insufficient')
  const profile = computed(() => data.value?.profile ?? null)
  const stats = computed(() => data.value?.stats ?? null)

  const load = async (refresh = false) => {
    loading.value = true
    errorMessage.value = ''
    try {
      const res = await aiApi.getProfile(refresh)
      data.value = res.data
    } catch (error) {
      errorMessage.value = getApiErrorMessage(error, 'Não foi possível montar seu perfil literário agora.')
    } finally {
      loading.value = false
      loaded.value = true
    }
  }

  return { data, profile, stats, isInsufficient, loading, errorMessage, loaded, load }
}
