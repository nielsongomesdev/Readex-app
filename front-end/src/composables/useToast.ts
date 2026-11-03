import { ref } from 'vue'

export type ToastKind = 'success' | 'error' | 'info' | 'mascot'

export interface Toast {
  id: number
  kind: ToastKind
  message: string
  title?: string
  image?: string
}

export interface ToastOptions {
  title?: string
  image?: string
  duration?: number
}

const toasts = ref<Toast[]>([])
let nextId = 1

const DEFAULT_DURATION_MS = 4000

export function useToast() {
  const dismiss = (id: number) => {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  const show = (message: string, kind: ToastKind = 'info', options: ToastOptions = {}) => {
    const id = nextId++
    const toast: Toast = { id, kind, message }
    if (options.title) toast.title = options.title
    if (options.image) toast.image = options.image
    toasts.value = [...toasts.value, toast]
    window.setTimeout(() => dismiss(id), options.duration ?? DEFAULT_DURATION_MS)
    return id
  }

  return {
    toasts,
    show,
    dismiss,
    success: (message: string) => show(message, 'success'),
    error: (message: string) => show(message, 'error', { duration: 6000 }),
    info: (message: string) => show(message, 'info'),
    mascot: (message: string, options: ToastOptions = {}) => show(message, 'mascot', { duration: 5000, ...options }),
  }
}
