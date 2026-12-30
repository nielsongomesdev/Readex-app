import type { IconName } from '@/components/ui/AppIcon.vue'

export interface NavLink {
  name: string
  path: string
  icon: IconName
  bottomBarName?: string
}

export const BOTTOM_BAR_LIMIT = 5

export const NAV_LINKS: NavLink[] = [
  { name: 'Início', path: '/dashboard', icon: 'home', bottomBarName: 'Início' },
  { name: 'Minha Estante', path: '/estante', icon: 'book-open', bottomBarName: 'Estante' },
  { name: 'Explorar', path: '/explorar', icon: 'search', bottomBarName: 'Explorar' },
  { name: 'Readex AI', path: '/ai', icon: 'sparkles', bottomBarName: 'IA' },
  { name: 'Comunidade', path: '/comunidade', icon: 'users' },
  { name: 'Progresso', path: '/progresso', icon: 'chart-bar' },
  { name: 'Perfil', path: '/perfil', icon: 'user', bottomBarName: 'Perfil' },
]

export const BOTTOM_BAR_LINKS = NAV_LINKS.filter((link) => link.bottomBarName)

export const MOBILE_MENU_LINKS = NAV_LINKS.filter((link) => !link.bottomBarName)
