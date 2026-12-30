import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import SamplePreview from './SamplePreview.vue'

const WEB_URL = 'https://books.google.com/books?vid=ISBN9722325337'

function mountPreview(identifiers = ['ISBN:9722325337']) {
  return mount(SamplePreview, { props: { identifiers, webUrl: WEB_URL }, attachTo: document.body })
}

async function viewerSays(wrapper: VueWrapper, status: string, source: Window | null = frameWindow(wrapper)) {
  window.dispatchEvent(new MessageEvent('message', { data: { source: 'readex-sample-viewer', status }, source }))
  await nextTick()
}

function frameWindow(wrapper: VueWrapper): Window | null {
  return (wrapper.get('iframe').element as HTMLIFrameElement).contentWindow
}

beforeEach(() => vi.useFakeTimers())

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('SamplePreview', () => {
  it('abre a amostra num quadro em sandbox, sem acesso à origem do app', () => {
    const frame = mountPreview().get('iframe')

    expect(frame.attributes('src')).toBe('/sample-viewer.html#ISBN%3A9722325337')
    expect(frame.attributes('sandbox')).toContain('allow-scripts')
    expect(frame.attributes('sandbox')).not.toContain('allow-same-origin')
    expect(frame.attributes('title')).toBe('Amostra do livro no Google Books')
  })

  it('tira o aviso de carregando quando o visualizador mostra o livro', async () => {
    const wrapper = mountPreview()
    expect(wrapper.text()).toContain('Carregando amostra')

    await viewerSays(wrapper, 'ready')

    expect(wrapper.text()).not.toContain('Carregando amostra')
    expect(wrapper.get('iframe').classes()).not.toContain('hidden')
  })

  it('explica quando a editora não liberou amostra e oferece o link do Google Books', async () => {
    const wrapper = mountPreview()
    await viewerSays(wrapper, 'not-found')

    expect(wrapper.text()).toContain('Este livro não tem amostra liberada pela editora.')
    expect(wrapper.get('a.btn-secondary').attributes('href')).toBe(WEB_URL)
    expect(wrapper.get('iframe').classes()).toContain('hidden')
  })

  it('ignora mensagens que não vieram do quadro da amostra', async () => {
    const wrapper = mountPreview()
    await viewerSays(wrapper, 'not-found', window)

    expect(wrapper.text()).toContain('Carregando amostra')
  })

  it('desiste depois de 20 segundos sem resposta', async () => {
    const wrapper = mountPreview()
    vi.advanceTimersByTime(20000)
    await nextTick()

    expect(wrapper.text()).toContain('A amostra demorou demais para abrir')
  })

  it('sem identificador, avisa e nem carrega o quadro', () => {
    const wrapper = mountPreview([])

    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.text()).toContain('Não encontramos uma amostra deste livro no Google Books.')
  })
})
