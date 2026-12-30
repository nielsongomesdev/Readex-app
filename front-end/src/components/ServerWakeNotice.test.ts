import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ServerWakeNotice from './ServerWakeNotice.vue'
import { WAKING_NOTICE_DELAY_MS, watchSlowRequest } from '../services/serverWake'

describe('aviso de servidor acordando', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('aparece durante uma chamada lenta e some quando ela termina', async () => {
    const wrapper = mount(ServerWakeNotice, { global: { stubs: { Transition: false } } })
    expect(wrapper.find('[role="status"]').exists()).toBe(false)

    const stop = watchSlowRequest()
    vi.advanceTimersByTime(WAKING_NOTICE_DELAY_MS)
    await nextTick()
    expect(wrapper.get('[role="status"]').text()).toBe('O servidor está acordando. Isso pode levar até um minuto.')

    stop()
    await nextTick()
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })
})
