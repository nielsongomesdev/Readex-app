import { gsap } from 'gsap'
import type { App, Directive } from 'vue'

export const motion = {
  duration: {
    micro: 0.16,
    enter: 0.34,
    exit: 0.2,
    count: 0.9,
    grow: 0.7,
  },
  ease: {
    enter: 'power2.out',
    exit: 'power1.in',
    spring: 'back.out(1.6)',
  },
  stagger: 0.04,
  maxStaggerSteps: 10,
  revealOffset: 12,
  revealFallbackMs: 1800,
} as const

const reducedMotionQuery =
  typeof window !== 'undefined' && 'matchMedia' in window
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null

export function prefersReducedMotion(): boolean {
  return reducedMotionQuery?.matches ?? false
}

interface RevealState {
  observer?: IntersectionObserver
  fallback?: number
  done: boolean
}

const revealStates = new WeakMap<HTMLElement, RevealState>()

function finishReveal(el: HTMLElement, delay: number) {
  const state = revealStates.get(el)
  if (!state || state.done) return
  state.done = true
  state.observer?.disconnect()
  if (state.fallback) window.clearTimeout(state.fallback)

  gsap.fromTo(
    el,
    { opacity: 0, y: motion.revealOffset },
    {
      opacity: 1,
      y: 0,
      duration: motion.duration.enter,
      delay,
      ease: motion.ease.enter,
      clearProps: 'opacity,transform',
    },
  )
}

const reveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return

    const index = Math.min(binding.value ?? 0, motion.maxStaggerSteps)
    const delay = index * motion.stagger
    const state: RevealState = { done: false }
    revealStates.set(el, state)
    el.style.opacity = '0'

    state.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) finishReveal(el, delay)
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    state.observer.observe(el)

    state.fallback = window.setTimeout(() => {
      if (!state.done) {
        state.done = true
        state.observer?.disconnect()
        el.style.opacity = ''
      }
    }, motion.revealFallbackMs + delay * 1000)
  },
  beforeUnmount(el) {
    const state = revealStates.get(el)
    state?.observer?.disconnect()
    if (state?.fallback) window.clearTimeout(state.fallback)
    gsap.killTweensOf(el)
    revealStates.delete(el)
  },
}

const grow: Directive<HTMLElement, number | undefined> = {
  mounted(el) {
    if (prefersReducedMotion()) return
    gsap.from(el, {
      scaleX: 0,
      transformOrigin: 'left center',
      duration: motion.duration.grow,
      ease: motion.ease.enter,
      delay: 0.1,
      clearProps: 'transform',
    })
  },
  beforeUnmount(el) {
    gsap.killTweensOf(el)
  },
}

interface CountState {
  tween?: gsap.core.Tween
  current: number
}

const countStates = new WeakMap<HTMLElement, CountState>()

function parseCount(value: unknown): { number: number; suffix: string } | null {
  const match = String(value ?? '').match(/^(\d+)(.*)$/)
  if (!match) return null
  return { number: Number(match[1]), suffix: match[2] ?? '' }
}

function renderCount(el: HTMLElement, value: unknown, animate: boolean) {
  const parsed = parseCount(value)
  const state = countStates.get(el) ?? { current: 0 }
  countStates.set(el, state)
  state.tween?.kill()

  if (!parsed) {
    el.textContent = String(value ?? '')
    return
  }

  if (!animate || prefersReducedMotion() || parsed.number === state.current) {
    state.current = parsed.number
    el.textContent = `${parsed.number}${parsed.suffix}`
    return
  }

  const counter = { value: state.current }
  state.tween = gsap.to(counter, {
    value: parsed.number,
    duration: motion.duration.count,
    ease: motion.ease.enter,
    onUpdate: () => {
      el.textContent = `${Math.round(counter.value)}${parsed.suffix}`
    },
    onComplete: () => {
      state.current = parsed.number
      el.textContent = `${parsed.number}${parsed.suffix}`
    },
  })
}

const countUp: Directive<HTMLElement, number | string | undefined> = {
  mounted(el, binding) {
    renderCount(el, binding.value, true)
  },
  updated(el, binding) {
    if (binding.value !== binding.oldValue) renderCount(el, binding.value, true)
  },
  beforeUnmount(el) {
    countStates.get(el)?.tween?.kill()
    countStates.delete(el)
  },
}

export function pop(el: Element | null | undefined) {
  if (!el || prefersReducedMotion()) return
  gsap.killTweensOf(el)
  gsap.fromTo(
    el,
    { scale: 1 },
    {
      keyframes: [
        { scale: 1.28, duration: motion.duration.micro, ease: 'power2.out' },
        { scale: 1, duration: motion.duration.micro * 1.6, ease: motion.ease.spring },
      ],
      clearProps: 'transform',
    },
  )
}

export const motionPlugin = {
  install(app: App) {
    app.directive('reveal', reveal)
    app.directive('grow', grow)
    app.directive('count-up', countUp)
  },
}
