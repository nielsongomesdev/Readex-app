import { createRouter, createWebHistory } from 'vue-router'
import { clearSession, isAuthenticated } from '../store/userStore'
import { onSessionExpired } from '../services/api'
import OnboardingView from '../views/OnboardingView.vue'
import LoginView from '../views/LoginView.vue'
import AppLayout from '../layouts/AppLayout.vue'

const APP_NAME = 'Readex'
const HASH_SCROLL_OFFSET = 24

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, top: HASH_SCROLL_OFFSET }
    return { top: 0 }
  },
  routes: [
    { path: '/', name: 'onboarding', component: OnboardingView, meta: { guestOnly: true, title: 'Bem-vindo' } },
    { path: '/login', name: 'login', component: LoginView, meta: { guestOnly: true, title: 'Entrar' } },
    { path: '/auth-callback', name: 'auth-callback', component: () => import('../views/AuthCallback.vue'), meta: { title: 'Validando login' } },
    { path: '/cadastro', name: 'cadastro', component: () => import('../views/CadastroView.vue'), meta: { guestOnly: true, title: 'Criar conta' } },
    { path: '/register', redirect: '/cadastro' },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('../views/ForgotPasswordView.vue'),
      meta: { guestOnly: true, title: 'Recuperar senha' },
    },
    {
      path: '/reset-password',
      name: 'reset-password',
      component: () => import('../views/ResetPasswordView.vue'),
      meta: { guestOnly: true, title: 'Redefinir senha' },
    },
    { path: '/privacidade', name: 'privacy', component: () => import('../views/PrivacyView.vue'), meta: { title: 'Política de Privacidade' } },
    { path: '/ler/:id', name: 'reader', component: () => import('../views/ReaderView.vue'), meta: { requiresAuth: true, title: 'Sessão de leitura' } },
    {
      path: '/',
      component: AppLayout,
      meta: { requiresAuth: true },
      children: [
        { path: 'dashboard', name: 'dashboard', component: () => import('../views/DashboardView.vue'), meta: { title: 'Início' } },
        { path: 'estante', name: 'estante', component: () => import('../views/EstanteView.vue'), meta: { title: 'Minha Estante' } },
        { path: 'explorar', name: 'explore', component: () => import('../views/ExploreView.vue'), meta: { title: 'Explorar' } },
        { path: 'ai', name: 'ai', component: () => import('../views/ReadexAiView.vue'), meta: { title: 'Readex AI' } },
        { path: 'comunidade', name: 'community', component: () => import('../views/ComunidadeView.vue'), meta: { title: 'Comunidade' } },
        { path: 'progresso', name: 'progress', component: () => import('../views/ProgressoView.vue'), meta: { title: 'Progresso' } },
        { path: 'perfil', name: 'profile', component: () => import('../views/PerfilView.vue'), meta: { title: 'Perfil' } },
        { path: 'leitores/:id', name: 'reader-profile', component: () => import('../views/PerfilView.vue'), meta: { title: 'Leitor' } },
        { path: 'configuracoes', name: 'settings', component: () => import('../views/SettingsView.vue'), meta: { title: 'Configurações' } },
        { path: 'livro/:id', name: 'book-details', component: () => import('../views/BookDetailsView.vue'), meta: { title: 'Detalhes do livro' } },
        { path: 'livro/:id/resenha', name: 'write-review', component: () => import('../views/WriteReviewView.vue'), meta: { title: 'Escrever resenha' } },
      ],
    },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue'), meta: { title: 'Página não encontrada' } },
  ],
})

router.beforeEach((to) => {
  const authenticated = isAuthenticated()

  if (to.meta.requiresAuth && !authenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guestOnly && authenticated && to.name !== 'reset-password') {
    return { name: 'dashboard' }
  }

  return true
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : ''
  document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} - Controle suas leituras`
})

export async function leaveExpiredSession() {
  clearSession()
  await router.isReady()
  const current = router.currentRoute.value
  if (!current.meta.requiresAuth) return
  await router.replace({ name: 'login', query: { expired: '1', redirect: current.fullPath } })
}

onSessionExpired(() => void leaveExpiredSession())

export default router
