import { describe, expect, it } from 'vitest'
import tailwindConfig from '../../tailwind.config.js?raw'
import sidebar from '../components/layout/Sidebar.vue?raw'
import layout from './AppLayout.vue?raw'

const widthClasses = (markup: string) => markup.match(/(?<![\w:-])w-[\w[\].]+/g) ?? []

describe('largura da barra lateral', () => {
  const asideStart = sidebar.indexOf('<aside')
  const asideTag = sidebar.slice(asideStart, sidebar.indexOf('>', asideStart))

  it('define a largura em um único token do tema', () => {
    expect(tailwindConfig).toMatch(/spacing:\s*\{\s*sidebar:\s*'18rem'/)
  })

  it('usa só o token como largura da barra', () => {
    expect(widthClasses(asideTag)).toEqual(['w-sidebar'])
  })

  it('afasta o conteúdo pela mesma largura da barra', () => {
    expect(layout).toContain('lg:pl-sidebar')
    expect(layout).not.toMatch(/lg:pl-\d/)
  })
})
