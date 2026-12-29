import { defineComponent, h } from 'vue'
import type { AxiosResponse } from 'axios'

export interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

export function apiResponse<T>(data: T): AxiosResponse<T> {
  return { data, status: 200, statusText: 'OK', headers: {}, config: {} } as AxiosResponse<T>
}

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  render() {
    return h('a', this.$slots.default?.())
  },
})

export const viewMountOptions = {
  shallow: true,
  global: {
    renderStubDefaultSlot: true,
    stubs: { RouterLink: RouterLinkStub },
    directives: { reveal: {}, grow: {}, 'count-up': {} },
  },
}
