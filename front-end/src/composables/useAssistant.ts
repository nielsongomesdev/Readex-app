import { computed, ref } from 'vue'
import { aiApi, type AssistantMessage } from '@/services/ai'
import { getApiErrorMessage } from '@/services/api'

export const STARTER_PROMPTS = [
  'O que devo ler em seguida?',
  'Quais padrões aparecem nas minhas avaliações?',
  'Monte um plano para ler 3 livros este mês.',
  'Compare dois livros da minha estante.',
  'Como diversificar minhas próximas leituras?',
]

export const MESSAGE_MAX_LENGTH = 1000

export function useAssistant() {
  const conversationId = ref<string | null>(null)
  const messages = ref<AssistantMessage[]>([])
  const loadingHistory = ref(true)
  const sending = ref(false)
  const clearing = ref(false)
  const errorMessage = ref('')
  const lastFailedMessage = ref('')

  const isEmpty = computed(() => messages.value.length === 0)
  const latestFollowUps = computed(() => {
    const last = messages.value[messages.value.length - 1]
    return last?.role === 'assistant' ? (last.meta?.followUps ?? []) : []
  })

  const loadHistory = async () => {
    loadingHistory.value = true
    try {
      const res = await aiApi.getConversation()
      conversationId.value = res.data.id
      messages.value = res.data.messages
    } catch (error) {
      errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar a conversa.')
    } finally {
      loadingHistory.value = false
    }
  }

  const send = async (text: string) => {
    const message = text.trim().slice(0, MESSAGE_MAX_LENGTH)
    if (!message || sending.value) return false
    sending.value = true
    errorMessage.value = ''
    lastFailedMessage.value = ''
    try {
      const res = await aiApi.sendMessage(message)
      conversationId.value = res.data.conversationId
      messages.value = [...messages.value, res.data.userMessage, res.data.assistantMessage]
      return true
    } catch (error) {
      lastFailedMessage.value = message
      errorMessage.value = getApiErrorMessage(error, 'O assistente não conseguiu responder agora. Tente novamente.')
      return false
    } finally {
      sending.value = false
    }
  }

  const retry = () => (lastFailedMessage.value ? send(lastFailedMessage.value) : Promise.resolve(false))

  const clear = async () => {
    clearing.value = true
    try {
      await aiApi.clearConversation()
      conversationId.value = null
      messages.value = []
      errorMessage.value = ''
      return true
    } catch (error) {
      errorMessage.value = getApiErrorMessage(error, 'Não foi possível apagar a conversa.')
      return false
    } finally {
      clearing.value = false
    }
  }

  return {
    conversationId,
    messages,
    loadingHistory,
    sending,
    clearing,
    errorMessage,
    isEmpty,
    latestFollowUps,
    loadHistory,
    send,
    retry,
    clear,
  }
}
