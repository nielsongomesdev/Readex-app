import { describe, expect, it } from 'vitest'
import layout from './AppLayout.vue?raw'

const classesOf = (tagStart: string) => {
  const start = layout.indexOf(tagStart)
  const tag = layout.slice(start, layout.indexOf('>', start))
  return /class="([^"]*)"/.exec(tag)?.[1]?.split(/\s+/) ?? []
}

describe('barra inferior do celular', () => {
  const bar = classesOf('<nav')
  const content = classesOf('<main')

  it('soma a área segura do aparelho à altura da barra em vez de tirar espaço dos ícones', () => {
    expect(bar).toEqual(expect.arrayContaining(['safe-bottom', 'h-16', 'box-content']))
  })

  it('afasta o conteúdo da barra contando a área segura', () => {
    expect(content).toContain('pb-[calc(6rem+env(safe-area-inset-bottom))]')
  })
})
