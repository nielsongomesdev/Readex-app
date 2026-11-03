import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RichText from './RichText.vue'

describe('RichText', () => {
  it('converte títulos, negrito e listas em elementos', () => {
    const wrapper = mount(RichText, {
      props: { text: '## Para você\n\nLeia **Dom Casmurro** primeiro.\n\n- Machado de Assis\n- Eça de Queirós\n\n1. Primeiro\n2. Segundo' },
    })
    expect(wrapper.find('h3').text()).toBe('Para você')
    expect(wrapper.find('strong').text()).toBe('Dom Casmurro')
    expect(wrapper.findAll('ul li')).toHaveLength(2)
    expect(wrapper.findAll('ol li')).toHaveLength(2)
  })

  it('nunca interpreta HTML vindo do texto', () => {
    const wrapper = mount(RichText, { props: { text: 'Cuidado <script>alert(1)</script> <img src=x onerror=alert(1)>' } })
    expect(wrapper.find('script').exists()).toBe(false)
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('<script>alert(1)</script>')
  })
})
