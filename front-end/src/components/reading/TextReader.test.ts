import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import TextReader from './TextReader.vue'

beforeAll(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

const pages = ['Primeira página com _ênfase_ no texto.', 'Segunda página.', 'Terceira e última página.']

const mountReader = (page: number) =>
  mount(TextReader, {
    props: { pages, page, title: 'Livro de teste' },
    global: { stubs: { ProgressBar: true } },
    attachTo: document.body,
  })

const buttonByLabel = (wrapper: ReturnType<typeof mountReader>, label: string) =>
  wrapper.findAll('button').find((button) => button.attributes('aria-label') === label)

describe('TextReader', () => {
  it('mostra a página atual e converte as marcas de ênfase em itálico', () => {
    const wrapper = mountReader(1)
    expect(wrapper.text()).toContain('Página 1 de 3')
    expect(wrapper.find('article em').text()).toBe('ênfase')
    expect(wrapper.find('article').text()).not.toContain('_')
    wrapper.unmount()
  })

  it('avança e volta de página pelos botões e pelo teclado', async () => {
    const wrapper = mountReader(2)
    await buttonByLabel(wrapper, 'Próxima página')!.trigger('click')
    expect(wrapper.emitted('update:page')?.[0]).toEqual([3])

    await buttonByLabel(wrapper, 'Página anterior')!.trigger('click')
    expect(wrapper.emitted('update:page')?.[1]).toEqual([1])

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(wrapper.emitted('update:page')?.[2]).toEqual([3])
    wrapper.unmount()
  })

  it('não conclui a leitura pelo teclado na última página', () => {
    const wrapper = mountReader(3)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown' }))

    expect(wrapper.emitted('finished')).toBeUndefined()
    expect(wrapper.emitted('update:page')).toBeUndefined()
    wrapper.unmount()
  })

  it('emite conclusão na última página', async () => {
    const wrapper = mountReader(3)
    await buttonByLabel(wrapper, 'Concluir leitura')!.trigger('click')
    expect(wrapper.emitted('finished')).toHaveLength(1)
    expect(wrapper.emitted('update:page')).toBeUndefined()
    wrapper.unmount()
  })
})

describe('TextReader no celular', () => {
  const hiddenOnPhones = (element: Element) => element.closest('.hidden') !== null

  it('mostra o texto dos botões de página em qualquer largura', () => {
    const wrapper = mountReader(2)
    const previous = buttonByLabel(wrapper, 'Página anterior')!
    const next = buttonByLabel(wrapper, 'Próxima página')!

    expect(previous.text()).toBe('Anterior')
    expect(next.text()).toBe('Próxima')
    expect(previous.findAll('span').some((label) => hiddenOnPhones(label.element))).toBe(false)
    expect(next.findAll('span').some((label) => hiddenOnPhones(label.element))).toBe(false)
    wrapper.unmount()
  })

  it('mostra o texto de conclusão na última página', () => {
    const wrapper = mountReader(3)

    expect(buttonByLabel(wrapper, 'Concluir leitura')!.text()).toBe('Concluir')
    wrapper.unmount()
  })

  it('dá aos botões de página a altura mínima de toque e uma linha própria', () => {
    const wrapper = mountReader(2)

    for (const label of ['Página anterior', 'Próxima página']) {
      const classes = buttonByLabel(wrapper, label)!.classes()
      expect(classes).toEqual(expect.arrayContaining(['min-h-[44px]', 'flex-1']))
    }
    expect(wrapper.find('input[type="range"]').element.closest('label')!.classList.contains('basis-full')).toBe(true)
    wrapper.unmount()
  })
})

describe('TextReader no modo foco', () => {
  const HIDE_DELAY_MS = 2500
  const SCREEN_HEIGHT = 768

  const controlsBar = (wrapper: ReturnType<typeof mountReader>) => buttonByLabel(wrapper, 'Próxima página')!.element.closest('.fixed')!
  const controlsHidden = (wrapper: ReturnType<typeof mountReader>) => controlsBar(wrapper).classList.contains('opacity-0')

  const enterFocusWithHiddenControls = async () => {
    vi.useFakeTimers()
    vi.stubGlobal('innerHeight', SCREEN_HEIGHT)
    const wrapper = mountReader(2)
    await buttonByLabel(wrapper, 'Entrar no modo foco em tela cheia')!.trigger('click')
    await flushPromises()
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    await flushPromises()
    return wrapper
  }

  const moveMouseTo = async (y: number) => {
    window.dispatchEvent(new MouseEvent('mousemove', { clientY: y }))
    await flushPromises()
  }

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('esconde os controles depois de alguns segundos e deixa só a linha de progresso', async () => {
    const wrapper = await enterFocusWithHiddenControls()

    expect(controlsHidden(wrapper)).toBe(true)
    expect(buttonByLabel(wrapper, 'Sair do modo foco')).toBeUndefined()
    wrapper.unmount()
  })

  it('mexer o mouse no meio da página não traz os controles de volta', async () => {
    const wrapper = await enterFocusWithHiddenControls()
    await moveMouseTo(SCREEN_HEIGHT / 2)

    expect(controlsHidden(wrapper)).toBe(true)
    wrapper.unmount()
  })

  it.each([
    ['inferior', SCREEN_HEIGHT - 10],
    ['superior', 10],
  ])('levar o mouse até a borda %s mostra os controles', async (_edge, y) => {
    const wrapper = await enterFocusWithHiddenControls()
    await moveMouseTo(y)

    expect(controlsHidden(wrapper)).toBe(false)
    expect(buttonByLabel(wrapper, 'Sair do modo foco')).toBeDefined()
    wrapper.unmount()
  })

  it('virar a página pelo teclado não mostra os controles', async () => {
    const wrapper = await enterFocusWithHiddenControls()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await flushPromises()

    expect(wrapper.emitted('update:page')?.[0]).toEqual([3])
    expect(controlsHidden(wrapper)).toBe(true)
    wrapper.unmount()
  })

  it('navegar com Tab mostra os controles, e o foco do teclado os mantém visíveis', async () => {
    const wrapper = await enterFocusWithHiddenControls()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    await flushPromises()
    expect(controlsHidden(wrapper)).toBe(false)

    await buttonByLabel(wrapper, 'Próxima página')!.trigger('focusin')
    vi.advanceTimersByTime(HIDE_DELAY_MS * 2)
    await flushPromises()

    expect(controlsHidden(wrapper)).toBe(false)
    wrapper.unmount()
  })

  it('Esc sai do modo foco', async () => {
    const wrapper = await enterFocusWithHiddenControls()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()

    expect(wrapper.emitted('update:focus')?.at(-1)).toEqual([false])
    expect(buttonByLabel(wrapper, 'Entrar no modo foco em tela cheia')).toBeDefined()
    wrapper.unmount()
  })
})


describe('TextReader com tradução', () => {
  const ENGLISH_PAGE =
    'Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, and what is the use of a book, thought Alice, without pictures or conversations? So she was considering in her own mind whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies.'
  const englishPages = Array.from({ length: 6 }, (_, index) => `${ENGLISH_PAGE} Page ${index + 1}.`)

  const mountEnglishReader = async (page = 1) => {
    const wrapper = mount(TextReader, {
      props: { pages: englishPages, page, title: 'Alice' },
      global: { stubs: { ProgressBar: true } },
      attachTo: document.body,
    })
    await flushPromises()
    return wrapper
  }

  const installTranslator = (translate = vi.fn(async (text: string) => `Traduzido: ${text.slice(-7)}`)) => {
    vi.stubGlobal('Translator', {
      availability: vi.fn(async () => 'available'),
      create: vi.fn(async () => ({ translate, destroy: vi.fn() })),
    })
    return translate
  }

  const pageRequests = (translate: ReturnType<typeof installTranslator>) => translate.mock.calls.filter(([text]) => text !== 'Alice')

  const translateButton = (wrapper: Awaited<ReturnType<typeof mountEnglishReader>>) =>
    wrapper.findAll('button').find((button) => ['Traduzir', 'Ver original'].includes(button.text()))

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.stubGlobal('scrollTo', vi.fn())
  })

  it('não mostra o botão em navegador sem tradutor', async () => {
    const wrapper = await mountEnglishReader()

    expect(translateButton(wrapper)).toBeUndefined()
    wrapper.unmount()
  })

  it('não mostra o botão em livro que já está em português', async () => {
    installTranslator()
    const wrapper = mount(TextReader, {
      props: { pages, page: 1, title: 'Livro de teste' },
      global: { stubs: { ProgressBar: true } },
    })
    await flushPromises()

    expect(translateButton(wrapper)).toBeUndefined()
    wrapper.unmount()
  })

  it('traduz a página atual e identifica a tradução como automática', async () => {
    installTranslator()
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()

    expect(wrapper.get('article').text()).toContain('Traduzido: Page 1.')
    expect(wrapper.get('article').attributes('lang')).toBe('pt-BR')
    expect(wrapper.text()).toContain('Tradução automática feita no seu aparelho. Pode conter erros.')
    expect(translateButton(wrapper)!.attributes('aria-pressed')).toBe('true')
    wrapper.unmount()
  })

  it('entrega o título traduzido junto com a página e o retira ao voltar ao original', async () => {
    installTranslator(vi.fn(async (text: string) => (text === 'Alice' ? 'Alice traduzida' : `Traduzido: ${text.slice(-7)}`)))
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:translatedTitle')?.at(-1)).toEqual(['Alice traduzida'])

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:translatedTitle')?.at(-1)).toEqual([null])
    wrapper.unmount()
  })

  it('mantém o título original quando só a tradução do título falha', async () => {
    installTranslator(
      vi.fn(async (text: string) => (text === 'Alice' ? Promise.reject(new Error('falha')) : `Traduzido: ${text.slice(-7)}`)),
    )
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()

    expect(wrapper.emitted('update:translatedTitle')).toBeUndefined()
    expect(wrapper.get('article').text()).toContain('Traduzido: Page 1.')
    wrapper.unmount()
  })

  it('volta ao original pelo mesmo botão', async () => {
    installTranslator()
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()
    await translateButton(wrapper)!.trigger('click')
    await flushPromises()

    expect(wrapper.get('article').text()).toContain('Alice was beginning')
    expect(wrapper.get('article').attributes('lang')).toBeUndefined()
    wrapper.unmount()
  })

  it('traduz a página seguinte ao virar a folha, sem traduzir de novo a que já foi', async () => {
    const translate = installTranslator()
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()
    await wrapper.setProps({ page: 2 })
    await flushPromises()
    await wrapper.setProps({ page: 1 })
    await flushPromises()

    expect(pageRequests(translate)).toHaveLength(2)
    expect(wrapper.get('article').text()).toContain('Traduzido: Page 1.')
    wrapper.unmount()
  })

  it('deixa voltar ao original enquanto o tradutor ainda não respondeu', async () => {
    installTranslator(vi.fn(() => new Promise<string>(() => undefined)))
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()
    expect(wrapper.get('article').attributes('aria-busy')).toBe('true')
    expect(translateButton(wrapper)!.attributes('disabled')).toBeUndefined()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()

    expect(wrapper.get('article').attributes('aria-busy')).toBe('false')
    expect(wrapper.get('article').text()).toContain('Alice was beginning')
    expect(translateButton(wrapper)!.text()).toBe('Traduzir')
    wrapper.unmount()
  })

  it('não pede a mesma página duas vezes quando o leitor liga a tradução de novo durante a espera', async () => {
    const translate = installTranslator(vi.fn(() => new Promise<string>(() => undefined)))
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()
    await translateButton(wrapper)!.trigger('click')
    await translateButton(wrapper)!.trigger('click')
    await flushPromises()

    expect(pageRequests(translate)).toHaveLength(1)
    expect(translate).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('mantém o original e desliga a tradução quando o navegador falha', async () => {
    installTranslator(vi.fn(async () => Promise.reject(new Error('falha'))))
    const wrapper = await mountEnglishReader()

    await translateButton(wrapper)!.trigger('click')
    await flushPromises()

    expect(wrapper.get('article').text()).toContain('Alice was beginning')
    expect(translateButton(wrapper)!.text()).toBe('Traduzir')
    wrapper.unmount()
  })
})
