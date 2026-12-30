<script setup lang="ts">
import { useRouter } from 'vue-router'
import { avatarUrl, handle, logout, name } from '../../store/userStore'
import { useConfirm } from '../../composables/useConfirm'
import { signOutConfirmation } from '../../services/signOut'
import AppIcon, { type IconName } from '../ui/AppIcon.vue'
import UserAvatar from '../ui/UserAvatar.vue'
import QuickPreferences from '../ui/QuickPreferences.vue'
import FollowerNotices from './FollowerNotices.vue'
import InstallApp from './InstallApp.vue'
import mascotLogo from '../../assets/images/mascote-3.png'
import mascotBye from '../../assets/images/mascote-2.png'

defineOptions({ name: 'AppSidebar' })

const props = defineProps<{ isMobile?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const router = useRouter()
const { confirm: confirmDialog } = useConfirm()

interface NavLink {
  name: string
  path: string
  icon: IconName
}

const mainLinks: NavLink[] = [
  { name: 'Início', path: '/dashboard', icon: 'home' },
  { name: 'Minha Estante', path: '/estante', icon: 'book-open' },
  { name: 'Explorar', path: '/explorar', icon: 'search' },
  { name: 'Readex AI', path: '/ai', icon: 'sparkles' },
  { name: 'Comunidade', path: '/comunidade', icon: 'users' },
  { name: 'Progresso', path: '/progresso', icon: 'chart-bar' },
  { name: 'Perfil', path: '/perfil', icon: 'user' },
]

const handleLinkClick = () => {
  if (props.isMobile) emit('close')
}

const handleLogout = async () => {
  const confirmed = await confirmDialog(await signOutConfirmation(mascotBye))
  if (!confirmed) return
  logout()
  emit('close')
  router.push('/login')
}
</script>

<template>
  <aside
    class="flex h-dvh w-sidebar flex-col border-r border-border bg-surface text-fg"
    :class="isMobile ? 'shadow-pop' : 'fixed left-0 top-0'"
  >
    <div class="flex h-16 items-center justify-between border-b border-border px-5">
      <RouterLink to="/dashboard" class="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="handleLinkClick">
        <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-2">
          <img :src="mascotLogo" alt="" class="h-7 w-7 object-contain" />
        </span>
        <span class="text-lg font-bold tracking-wide text-primary">Readex</span>
      </RouterLink>
      <button v-if="isMobile" type="button" class="icon-btn text-fg-muted" aria-label="Fechar menu" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </div>

    <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navegação principal">
      <RouterLink
        v-for="link in mainLinks"
        :key="link.path"
        :to="link.path"
        class="group flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-medium text-fg-muted transition duration-150 hover:bg-primary/10 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        active-class="!bg-ink !text-ink-fg shadow-sm"
        @click="handleLinkClick"
      >
        <AppIcon :name="link.icon" class="h-5 w-5" />
        {{ link.name }}
      </RouterLink>

      <div class="divider !my-3"></div>

      <FollowerNotices v-if="!isMobile" variant="row" />

      <RouterLink
        to="/configuracoes"
        class="group flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-medium text-fg-muted transition duration-150 hover:bg-primary/10 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        active-class="!bg-ink !text-ink-fg shadow-sm"
        @click="handleLinkClick"
      >
        <AppIcon name="cog" class="h-5 w-5" />
        Configurações
      </RouterLink>

      <QuickPreferences variant="row" placement="top" align="left" />

      <InstallApp />
    </nav>

    <div class="border-t border-border p-3">
      <div class="flex items-center gap-3 rounded-2xl border border-border bg-surface-2 p-3">
        <RouterLink to="/perfil" class="flex min-w-0 flex-1 items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="handleLinkClick">
          <UserAvatar :src="avatarUrl" :name="name || 'Leitor'" size-class="h-10 w-10" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-bold leading-tight text-fg">{{ name || 'Leitor' }}</span>
            <span class="mt-0.5 block truncate text-[11px] font-semibold text-fg-muted">{{ handle || 'Leitor no Readex' }}</span>
          </span>
        </RouterLink>
        <button type="button" class="icon-btn h-9 w-9 text-fg-muted hover:text-danger" aria-label="Sair da conta" title="Sair da conta" @click="handleLogout">
          <AppIcon name="logout" class="h-5 w-5" />
        </button>
      </div>
    </div>
  </aside>
</template>
