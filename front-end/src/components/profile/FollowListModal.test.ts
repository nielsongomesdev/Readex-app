import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import FollowListModal, { type FollowListKind } from './FollowListModal.vue'
import { usersApi, type FollowEdge, type PublicUser } from '@/services/users'
import { clearSession, setSession } from '@/store/userStore'

type Edges = Awaited<ReturnType<typeof usersApi.followersOf>>

const reader = (id: string, name: string, handle: string | null = null): PublicUser => ({
  id,
  name,
  handle,
  bio: null,
  avatarUrl: null,
  createdAt: '2026-01-01T00:00:00.000Z',
})

const edges = (data: Partial<FollowEdge>[]) => ({ data }) as Edges

const mountModal = (props: { userId: string; kind: FollowListKind | null; isOwn: boolean }) =>
  mount(FollowListModal, { props, attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } })

const dialog = () => document.body.querySelector('[role="dialog"]')
const rowTexts = () => [...(dialog()?.querySelectorAll('li') ?? [])].map((item) => item.textContent?.replace(/\s+/g, ' ').trim() ?? '')

describe('FollowListModal', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setSession('token', { id: 'alice', name: 'Alice', email: 'alice@readex.test' })
    vi.spyOn(usersApi, 'followersOf').mockResolvedValue(edges([{ follower: reader('bruno', 'Bruno Ramalho', 'bruno') }]))
    vi.spyOn(usersApi, 'followingOf').mockResolvedValue(
      edges([{ following: reader('carla', 'Carla Dias') }, { following: reader('alice', 'Alice') }]),
    )
  })

  afterEach(() => {
    wrapper.unmount()
    clearSession()
    vi.restoreAllMocks()
  })

  it('fica fechado e não busca nada enquanto nenhuma lista é pedida', () => {
    wrapper = mountModal({ userId: 'alice', kind: null, isOwn: true })

    expect(dialog()).toBeNull()
    expect(usersApi.followersOf).not.toHaveBeenCalled()
  })

  it('lista quem a pessoa segue, com link para o perfil de cada leitor', async () => {
    wrapper = mountModal({ userId: 'dora', kind: null, isOwn: false })

    await wrapper.setProps({ kind: 'following' })
    await flushPromises()

    expect(usersApi.followingOf).toHaveBeenCalledWith('dora')
    expect(dialog()?.textContent).toContain('Seguindo')
    expect(rowTexts()).toHaveLength(2)
    expect(rowTexts()[0]).toContain('Carla Dias')
    const links = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))
    expect(links).toEqual(['/leitores/carla', '/perfil'])
  })

  it('lista os seguidores com o nome de usuário e fecha ao escolher um leitor', async () => {
    wrapper = mountModal({ userId: 'alice', kind: null, isOwn: true })

    await wrapper.setProps({ kind: 'followers' })
    await flushPromises()

    expect(usersApi.followersOf).toHaveBeenCalledWith('alice')
    expect(rowTexts()[0]).toContain('Bruno Ramalho')
    expect(rowTexts()[0]).toContain('@bruno')

    await wrapper.findComponent(RouterLinkStub).trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('explica quando a lista está vazia, no próprio perfil e no de outro leitor', async () => {
    vi.mocked(usersApi.followingOf).mockResolvedValue(edges([]))
    wrapper = mountModal({ userId: 'alice', kind: null, isOwn: true })
    await wrapper.setProps({ kind: 'following' })
    await flushPromises()
    expect(dialog()?.textContent).toContain('Você ainda não segue ninguém')

    await wrapper.setProps({ kind: null })
    vi.mocked(usersApi.followersOf).mockResolvedValue(edges([]))
    await wrapper.setProps({ isOwn: false, kind: 'followers' })
    await flushPromises()
    expect(dialog()?.textContent).toContain('Este leitor ainda não tem seguidores.')
  })

  it('mostra o erro e busca de novo ao tentar novamente', async () => {
    vi.mocked(usersApi.followersOf).mockRejectedValueOnce(new Error('fora do ar'))
    wrapper = mountModal({ userId: 'alice', kind: null, isOwn: true })
    await wrapper.setProps({ kind: 'followers' })
    await flushPromises()

    const alert = dialog()?.querySelector('[role="alert"]')
    expect(alert).not.toBeNull()

    alert?.querySelector('button')?.click()
    await flushPromises()

    expect(usersApi.followersOf).toHaveBeenCalledTimes(2)
    expect(rowTexts()[0]).toContain('Bruno Ramalho')
  })
})
