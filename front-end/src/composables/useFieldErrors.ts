import { reactive, nextTick } from 'vue'
import { useToast } from './useToast'
import mascotAlert from '../assets/images/mascote-4.png'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const PASSWORD_MIN_LENGTH = 8

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim())
}

export function useFieldErrors<Field extends string>(labels: Record<Field, string>) {
  const errors = reactive<Record<string, string>>({})
  const toast = useToast()

  const set = (field: Field, message: string) => {
    errors[field] = message
  }

  const clear = (field?: Field) => {
    if (field) {
      delete errors[field]
      return
    }
    for (const key of Object.keys(errors)) {
      delete errors[key]
    }
  }

  const has = (field: Field): boolean => Boolean(errors[field])

  const hasAny = (): boolean => Object.keys(errors).length > 0

  const focusFirstInvalid = () => {
    nextTick(() => {
      const element = document.querySelector<HTMLElement>('[aria-invalid="true"]')
      element?.focus()
    })
  }

  const announce = () => {
    const fields = Object.keys(errors) as Field[]
    const first = fields[0]
    if (!first) return

    const message =
      fields.length === 1
        ? `Preencha o campo ${labels[first]}.`
        : `Preencha os campos: ${fields.map((field) => labels[field]).join(', ')}.`

    toast.mascot(message, { title: 'Falta pouco!', image: mascotAlert })
    focusFirstInvalid()
  }

  const inputClass = (field: Field): string => (has(field) ? 'input input-invalid' : 'input')

  const describedBy = (field: Field): string | undefined => (has(field) ? `${field}-error` : undefined)

  return { errors, set, clear, has, hasAny, focusFirstInvalid, announce, inputClass, describedBy }
}
