import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import FollowerNotices from './FollowerNotices.vue'
import { followerNotices, unseenFollowers } from '@/services/followerNotices'
import { usersApi, type FollowerNotice } from '@/services/users'

const notice = (id: string, name: string, unseen: boolean, followedBack = false): FollowerNotice => ({
  follower: { id, name, handle: null, bio: null, avatarUrl: null, createdAt: '2026-01-01T00:00:00.000Z' },
  followedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
  unseen,
  followedBack,
})

const mountNotices = (variant: 'icon' | 'row' = 'icon') =>
  mount(FollowerNotices, { props: { variant }, attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } })

const dialog = () => document.body.querySelector('[role="dialog"]')

describe('FollowerNotices', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    vi.spyOn(usersApi, 'markFollowersSeen').mockResolvedValue({} as Awaited<ReturnType<typeof usersApi.markFollowersSeen>>)
    followerNotices.value = [notice('bruno', 'Bruno Ramalho', true), notice('carla', 'Carla Dias', false, true)]
    unseenFollowers.value = 1
  })

  afterEach(() => {
    wrapper.unmount()
    followerNotices.value = []
    unseenFollowers.value = 0
    vi.restoreAllMocks()
  })

  it('mostra no sino quantos avisos novos existem', () => {
    wrapper = mountNotices()

    const bell = wrapper.get('button')
    expect(bell.attributes('aria-label')).toBe('Avisos: 1 novo')
    expect(bell.text()).toBe('1')
  })

  it('limita o número do selo a 9+', () => {
    unseenFollowers.value = 14
    wrapper = mountNotices('row')

    expect(wrapper.get('button').attributes('aria-label')).toBe('Avisos: 14 novos')
    expect(wrapper.get('button').text()).toContain('9+')
  })

  it('lista quem começou a seguir, destaca os novos e marca como vistos ao abrir', async () => {
    wrapper = mountNotices()

    await wrapper.get('button').trigger('click')

    const items = [...(dialog()?.querySelectorAll('li') ?? [])].map((item) => item.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    expect(items).toHaveLength(2)
    expect(items[0]).toContain('Bruno Ramalho começou a seguir você')
    expect(items[0]).toContain('há 5 min')
    expect(items[0]).toContain('Novo')
    expect(items[1]).toContain('Carla Dias começou a seguir você')
    expect(items[1]).not.toContain('Novo')
    expect(usersApi.markFollowersSeen).toHaveBeenCalledTimes(1)
    expect(wrapper.get('button').attributes('aria-label')).toBe('Avisos')
  })

  it('leva ao perfil de quem seguiu', async () => {
    wrapper = mountNotices()
    await wrapper.get('button').trigger('click')

    const links = wrapper.findAllComponents(RouterLinkStub)

    expect(links.map((link) => link.props('to'))).toEqual(['/leitores/bruno', '/leitores/carla'])
  })

  it('oferece seguir de volta só para quem ainda não é seguido', async () => {
    wrapper = mountNotices()
    await wrapper.get('button').trigger('click')

    const items = [...(dialog()?.querySelectorAll('li') ?? [])]

    expect(items[0]?.querySelector('button')?.getAttribute('aria-label')).toBe('Seguir Bruno Ramalho de volta')
    expect(items[1]?.querySelector('button')).toBeNull()
    expect(items[1]?.textContent).toContain('Seguindo')
  })

  it('segue de volta e troca o botão por "Seguindo"', async () => {
    const follow = vi.spyOn(usersApi, 'follow').mockResolvedValue({} as Awaited<ReturnType<typeof usersApi.follow>>)
    wrapper = mountNotices()
    await wrapper.get('button').trigger('click')

    dialog()?.querySelector<HTMLButtonElement>('li button')?.click()
    await flushPromises()

    expect(follow).toHaveBeenCalledWith('bruno')
    expect(dialog()?.querySelector('li button')).toBeNull()
    expect(dialog()?.querySelector('li')?.textContent).toContain('Seguindo')
  })

  it('mantém o botão quando seguir de volta falha', async () => {
    vi.spyOn(usersApi, 'follow').mockRejectedValue(new Error('sem rede'))
    wrapper = mountNotices()
    await wrapper.get('button').trigger('click')

    dialog()?.querySelector<HTMLButtonElement>('li button')?.click()
    await flushPromises()

    expect(dialog()?.querySelector<HTMLButtonElement>('li button')?.disabled).toBe(false)
  })

  it('explica quando ainda não há avisos', async () => {
    followerNotices.value = []
    unseenFollowers.value = 0
    wrapper = mountNotices()

    await wrapper.get('button').trigger('click')

    expect(dialog()?.textContent).toContain('Nenhum aviso por enquanto')
    expect(usersApi.markFollowersSeen).not.toHaveBeenCalled()
  })
})
