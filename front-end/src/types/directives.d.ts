import type { Directive } from 'vue'

declare module 'vue' {
  interface GlobalDirectives {
    vReveal: Directive<HTMLElement, number | undefined>
    vGrow: Directive<HTMLElement, number | undefined>
    vCountUp: Directive<HTMLElement, number | string | undefined>
  }
}

export {}
