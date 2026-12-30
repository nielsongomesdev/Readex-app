import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, type Ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { useTextTranslation } from './useTextTranslation'

const ENGLISH = 'It was the story of the captain and his ship that had not been told.'
const LATER_ENGLISH = 'The crew was not ready for the hunt, and it was the whale that had won.'
const PORTUGUESE = 'A história de um homem que não sabe se a mulher o traiu com um amigo de infância.'

const stubTranslator = (translate: (text: string) => Promise<string>) =>
  vi.stubGlobal('Translator', {
    availability: async () => 'available',
    create: async () => ({ translate, destroy: () => undefined }),
  })

const mountHost = async (groups: Ref<string[][]>) => {
  let translation!: ReturnType<typeof useTextTranslation>
  const host = defineComponent({
    setup() {
      translation = useTextTranslation(() => groups.value)
      return () => h('div')
    },
  })
  const wrapper = mount(host)
  await flushPromises()
  return { wrapper, translation }
}

describe('useTextTranslation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('traduz os grupos em inglês e mantém os em português', async () => {
    stubTranslator(async (text) => `PT: ${text}`)
    const { wrapper, translation } = await mountHost(ref([[ENGLISH, 'Sea stories'], [PORTUGUESE]]))

    await translation.toggle()

    expect(translation.shown(ENGLISH)).toBe(`PT: ${ENGLISH}`)
    expect(translation.shown('Sea stories')).toBe('PT: Sea stories')
    expect(translation.shown(PORTUGUESE)).toBe(PORTUGUESE)
    wrapper.unmount()
  })

  it('volta a mostrar o original ao desligar e não traduz de novo ao religar', async () => {
    const translate = vi.fn(async (text: string) => `PT: ${text}`)
    stubTranslator(translate)
    const { wrapper, translation } = await mountHost(ref([[ENGLISH]]))

    await translation.toggle()
    await translation.toggle()
    expect(translation.shown(ENGLISH)).toBe(ENGLISH)

    await translation.toggle()
    expect(translation.shown(ENGLISH)).toBe(`PT: ${ENGLISH}`)
    expect(translate).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('traduz também o texto em inglês que chega depois de ligada', async () => {
    stubTranslator(async (text) => `PT: ${text}`)
    const groups = ref([[ENGLISH]])
    const { wrapper, translation } = await mountHost(groups)
    await translation.toggle()

    groups.value = [[ENGLISH], [LATER_ENGLISH]]
    await flushPromises()

    expect(translation.shown(LATER_ENGLISH)).toBe(`PT: ${LATER_ENGLISH}`)
    wrapper.unmount()
  })

  it('não fica disponível sem texto em inglês nem sem tradutor no navegador', async () => {
    const withoutTranslator = await mountHost(ref([[ENGLISH]]))
    expect(withoutTranslator.translation.available.value).toBe(false)
    withoutTranslator.wrapper.unmount()

    stubTranslator(async (text) => text)
    const withoutEnglish = await mountHost(ref([[PORTUGUESE]]))
    expect(withoutEnglish.translation.available.value).toBe(false)
    withoutEnglish.wrapper.unmount()
  })

  it('desliga e mantém o original quando a tradução falha', async () => {
    stubTranslator(async () => {
      throw new Error('modelo indisponível')
    })
    const { wrapper, translation } = await mountHost(ref([[ENGLISH]]))

    await translation.toggle()

    expect(translation.active.value).toBe(false)
    expect(translation.shown(ENGLISH)).toBe(ENGLISH)
    wrapper.unmount()
  })
})
