import { ref } from 'vue'
import { aiApi, type SuggestedBook } from '@/services/ai'
import { getApiErrorMessage } from '@/services/api'

const EMPTY_MESSAGE = 'Ainda não encontramos recomendações verificadas no catálogo. Tente atualizar mais tarde.'

export function useRecommendations() {
  const items = ref<SuggestedBook[]>([])
  const loading = ref(false)
  const message = ref('')
  const generatedAt = ref<string | null>(null)
  const loaded = ref(false)

  const load = async (refresh = false) => {
    loading.value = true
    message.value = ''
    try {
      const res = await aiApi.getRecommendations(refresh)
      items.value = res.data.items
      generatedAt.value = res.data.generatedAt
      if (items.value.length === 0) message.value = EMPTY_MESSAGE
    } catch (error) {
      items.value = []
      message.value = getApiErrorMessage(error, 'Não foi possível gerar recomendações agora.')
    } finally {
      loading.value = false
      loaded.value = true
    }
  }

  return { items, loading, message, generatedAt, loaded, load }
}
