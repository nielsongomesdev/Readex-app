import type { ConfirmOptions } from '@/composables/useConfirm'
import { readPendingProgress } from '@/lib/pendingProgress'
import { settleWithin } from '@/lib/settleWithin'
import { userId } from '@/store/userStore'
import { syncPendingProgress } from './progressSync'

const SYNC_BEFORE_SIGN_OUT_MS = 4000
const SIGN_OUT_MESSAGE = 'Você vai precisar entrar de novo para acessar sua estante e suas resenhas.'
const UNSENT_PROGRESS_MESSAGE =
  'Há progresso de leitura neste aparelho que ainda não foi enviado. Se você sair agora, ele será perdido. Conecte-se à internet e tente de novo para não perder.'

const hasUnsentProgress = () => readPendingProgress(userId.value).length > 0

export async function signOutConfirmation(image: string): Promise<ConfirmOptions> {
  await settleWithin(syncPendingProgress(), SYNC_BEFORE_SIGN_OUT_MS, undefined)
  const unsent = hasUnsentProgress()
  return {
    title: 'Sair da conta?',
    message: unsent ? UNSENT_PROGRESS_MESSAGE : SIGN_OUT_MESSAGE,
    confirmLabel: unsent ? 'Sair mesmo assim' : 'Sair',
    cancelLabel: 'Continuar aqui',
    tone: unsent ? 'danger' : 'default',
    image,
  }
}
