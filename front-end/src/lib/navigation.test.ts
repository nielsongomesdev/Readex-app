import { describe, expect, it } from 'vitest'
import { BOTTOM_BAR_LIMIT, BOTTOM_BAR_LINKS, MOBILE_MENU_LINKS, NAV_LINKS } from './navigation'

const paths = (links: { path: string }[]) => links.map((link) => link.path)

describe('navegação do celular', () => {
  it('não repete no menu lateral nenhum destino da barra inferior', () => {
    const repeated = paths(MOBILE_MENU_LINKS).filter((path) => paths(BOTTOM_BAR_LINKS).includes(path))

    expect(repeated).toEqual([])
  })

  it('mantém todos os destinos alcançáveis entre a barra e o menu', () => {
    expect([...paths(BOTTOM_BAR_LINKS), ...paths(MOBILE_MENU_LINKS)].sort()).toEqual(paths(NAV_LINKS).sort())
  })

  it('respeita o limite de itens da barra inferior', () => {
    expect(BOTTOM_BAR_LINKS.length).toBeLessThanOrEqual(BOTTOM_BAR_LIMIT)
  })

  it('deixa no menu lateral só a Comunidade e o Progresso', () => {
    expect(MOBILE_MENU_LINKS.map((link) => link.name)).toEqual(['Comunidade', 'Progresso'])
  })
})
