import { ref } from 'vue'

export type ConfirmTone = 'default' | 'danger'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
  image?: string
}

interface ConfirmState extends Required<Omit<ConfirmOptions, 'image'>> {
  image?: string
}

const state = ref<ConfirmState | null>(null)
let resolver: ((value: boolean) => void) | null = null

function settle(value: boolean) {
  resolver?.(value)
  resolver = null
  state.value = null
}

export function useConfirm() {
  const confirm = (options: ConfirmOptions): Promise<boolean> => {
    if (resolver) settle(false)

    const next: ConfirmState = {
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel ?? 'Confirmar',
      cancelLabel: options.cancelLabel ?? 'Cancelar',
      tone: options.tone ?? 'default',
    }
    if (options.image) next.image = options.image
    state.value = next

    return new Promise<boolean>((resolve) => {
      resolver = resolve
    })
  }

  return {
    state,
    confirm,
    accept: () => settle(true),
    cancel: () => settle(false),
  }
}
