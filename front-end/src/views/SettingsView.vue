<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  avatarUrl,
  bio,
  deleteAccount,
  favoriteGenres,
  handle,
  logout,
  monthlyGoal,
  name,
  renewSessionToken,
  updateProfile,
  user,
} from '@/store/userStore'
import { getApiErrorMessage } from '@/services/api'
import { usersApi } from '@/services/users'
import { aiApi, useAiStatus } from '@/services/ai'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'
import { useFieldErrors, PASSWORD_MIN_LENGTH } from '@/composables/useFieldErrors'
import { FONT_OPTIONS, THEME_OPTIONS, fontScale, setFontScale, setTheme, theme } from '@/lib/preferences'
import { resizeImageFile } from '@/lib/image'
import PageHeader from '@/components/ui/PageHeader.vue'
import SegmentedControl, { type SegmentOption } from '@/components/ui/SegmentedControl.vue'
import AppModal from '@/components/ui/AppModal.vue'
import UserAvatar from '@/components/ui/UserAvatar.vue'
import FieldError from '@/components/FieldError.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { AVATAR_PRESETS, presetValue } from '@/lib/avatars'
import mascot1 from '@/assets/images/mascote-1.png'
import mascot2 from '@/assets/images/mascote-2.png'
import mascot6 from '@/assets/images/mascote-6.png'

const GENRE_OPTIONS = [
  'Ficção científica',
  'Fantasia',
  'Romance',
  'Suspense',
  'Terror',
  'Clássicos',
  'Poesia',
  'Biografia',
  'História',
  'Filosofia',
  'Negócios',
  'Desenvolvimento pessoal',
  'Ciência',
  'HQ e mangá',
]
const MAX_GENRES = 10
const HANDLE_PATTERN = /^[a-z0-9_.]{3,30}$/

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { confirm: confirmDialog } = useConfirm()
const { status: aiStatus } = useAiStatus()

const themeOptions: SegmentOption[] = THEME_OPTIONS.map((option) => ({
  value: option.value,
  label: option.label,
  description: option.description,
  icon: option.value === 'light' ? 'sun' : option.value === 'dark' ? 'moon' : 'monitor',
}))
const fontOptions: SegmentOption[] = FONT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))

const showEditModal = ref(false)
const editName = ref('')
const editHandle = ref('')
const editBio = ref('')
const editAvatar = ref('')
const savingProfile = ref(false)
const profileErrors = useFieldErrors<'name' | 'handle' | 'bio'>({ name: 'Nome', handle: 'Nome de usuário', bio: 'Biografia' })

const goalDraft = ref(monthlyGoal.value)
const genresDraft = ref<string[]>([...favoriteGenres.value])
const customGenre = ref('')
const savingReading = ref(false)

const readingDirty = computed(
  () => goalDraft.value !== monthlyGoal.value || JSON.stringify(genresDraft.value) !== JSON.stringify(favoriteGenres.value),
)

const showPasswordForm = ref(false)
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const savingPassword = ref(false)
const passwordErrors = useFieldErrors<'currentPassword' | 'newPassword' | 'confirmPassword'>({
  currentPassword: 'Senha atual',
  newPassword: 'Nova senha',
  confirmPassword: 'Confirmar nova senha',
})

const clearingAi = ref(false)
const deletingAccount = ref(false)

const assistantEnabled = computed(() => Boolean(aiStatus.value?.enabled && aiStatus.value.features.includes('assistant')))

const openEditModal = () => {
  editName.value = name.value
  editHandle.value = user.value?.handle ?? ''
  editBio.value = bio.value
  editAvatar.value = avatarUrl.value
  profileErrors.clear()
  showEditModal.value = true
}

const closeEditModal = () => {
  showEditModal.value = false
  if (route.query.edit) router.replace('/configuracoes')
}

const handleAvatarUpload = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    toast.error('Escolha um arquivo de imagem.')
    return
  }
  try {
    editAvatar.value = await resizeImageFile(file, 192)
  } catch {
    toast.error('Não foi possível processar a imagem. Tente outro arquivo.')
  }
}

const saveProfile = async () => {
  profileErrors.clear()
  const trimmedName = editName.value.trim()
  const normalizedHandle = editHandle.value.trim().replace(/^@/, '').toLowerCase()
  if (trimmedName.length < 2) profileErrors.set('name', 'Informe um nome com pelo menos 2 caracteres.')
  if (normalizedHandle && !HANDLE_PATTERN.test(normalizedHandle)) {
    profileErrors.set('handle', 'Use de 3 a 30 caracteres: letras minúsculas, números, ponto ou sublinhado.')
  }
  if (editBio.value.trim().length > 280) profileErrors.set('bio', 'A biografia pode ter no máximo 280 caracteres.')
  if (profileErrors.hasAny()) {
    profileErrors.focusFirstInvalid()
    return
  }

  savingProfile.value = true
  try {
    await updateProfile({
      name: trimmedName,
      ...(normalizedHandle ? { handle: normalizedHandle } : {}),
      bio: editBio.value.trim(),
      avatarUrl: editAvatar.value,
    })
    toast.success('Perfil atualizado.')
    closeEditModal()
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível salvar o perfil.'))
  } finally {
    savingProfile.value = false
  }
}

const adjustGoal = (delta: number) => {
  goalDraft.value = Math.min(100, Math.max(1, goalDraft.value + delta))
}

const toggleGenre = (genre: string) => {
  if (genresDraft.value.includes(genre)) {
    genresDraft.value = genresDraft.value.filter((item) => item !== genre)
    return
  }
  if (genresDraft.value.length >= MAX_GENRES) {
    toast.info(`Você pode escolher até ${MAX_GENRES} gêneros.`)
    return
  }
  genresDraft.value = [...genresDraft.value, genre]
}

const addCustomGenre = () => {
  const value = customGenre.value.trim()
  if (value.length < 2 || value.length > 40) return
  toggleGenre(value)
  customGenre.value = ''
}

const saveReadingPreferences = async () => {
  savingReading.value = true
  try {
    await updateProfile({ monthlyGoal: goalDraft.value, favoriteGenres: genresDraft.value })
    toast.success('Preferências de leitura salvas.')
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível salvar as preferências.'))
  } finally {
    savingReading.value = false
  }
}

const savePassword = async () => {
  passwordErrors.clear()
  if (!currentPassword.value) passwordErrors.set('currentPassword', 'Informe sua senha atual.')
  if (newPassword.value.length < PASSWORD_MIN_LENGTH) {
    passwordErrors.set('newPassword', `A nova senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  }
  if (confirmPassword.value !== newPassword.value) passwordErrors.set('confirmPassword', 'As senhas não coincidem.')
  if (passwordErrors.hasAny()) {
    passwordErrors.focusFirstInvalid()
    return
  }

  savingPassword.value = true
  try {
    const res = await usersApi.changePassword({ currentPassword: currentPassword.value, newPassword: newPassword.value })
    if (res.data?.token) renewSessionToken(res.data.token)
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    showPasswordForm.value = false
    toast.success('Senha alterada com sucesso.')
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível alterar a senha.'))
  } finally {
    savingPassword.value = false
  }
}

const clearAssistantHistory = async () => {
  const confirmed = await confirmDialog({
    title: 'Apagar o histórico do assistente?',
    message: 'Todas as conversas com o Readex AI serão excluídas da sua conta.',
    confirmLabel: 'Apagar',
    cancelLabel: 'Manter',
    tone: 'danger',
    image: mascot6,
  })
  if (!confirmed) return
  clearingAi.value = true
  try {
    await aiApi.clearConversation()
    toast.success('Histórico do assistente apagado.')
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível apagar o histórico.'))
  } finally {
    clearingAi.value = false
  }
}

const handleLogout = async () => {
  const confirmed = await confirmDialog({
    title: 'Sair da conta?',
    message: 'Você vai precisar entrar de novo para acessar sua estante e suas resenhas.',
    confirmLabel: 'Sair',
    cancelLabel: 'Continuar aqui',
    image: mascot2,
  })
  if (!confirmed) return
  logout()
  router.push('/login')
}

const handleDeleteAccount = async () => {
  const confirmed = await confirmDialog({
    title: 'Excluir sua conta?',
    message: 'Sua estante, progresso, resenhas, seguidores e histórico de IA serão apagados para sempre. Esta ação não pode ser desfeita.',
    confirmLabel: 'Excluir conta',
    cancelLabel: 'Cancelar',
    tone: 'danger',
    image: mascot1,
  })
  if (!confirmed) return
  deletingAccount.value = true
  try {
    await deleteAccount()
    router.push('/')
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível excluir a conta. Tente novamente.'))
  } finally {
    deletingAccount.value = false
  }
}

onMounted(() => {
  if (route.query.edit) openEditModal()
  if (route.hash === '#leitura') {
    window.setTimeout(() => document.getElementById('leitura')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
  }
})
</script>

<template>
  <div>
    <PageHeader title="Configurações" subtitle="Gerencie sua conta, preferências e privacidade." />

    <div class="grid grid-cols-1 gap-8 md:grid-cols-2">
      <div class="space-y-8">
        <section class="space-y-3" aria-labelledby="account-title">
          <h2 id="account-title" class="section-title pl-1">Conta</h2>
          <div class="card divide-y divide-border overflow-hidden">
            <div class="flex items-center gap-4 p-4">
              <UserAvatar :src="avatarUrl" :name="name || 'Leitor'" size-class="h-14 w-14" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-base font-bold text-fg">{{ name }}</p>
                <p class="truncate text-xs font-semibold text-fg-muted">{{ handle || user?.email }}</p>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" @click="openEditModal">
                <AppIcon name="pencil" class="h-4 w-4" />
                Editar
              </button>
            </div>

            <RouterLink to="/perfil" class="flex items-center justify-between p-4 text-sm font-semibold text-fg transition hover:bg-surface-2 focus:outline-none focus-visible:bg-surface-2">
              <span class="flex items-center gap-3.5"><AppIcon name="user" class="text-primary" /> Ver perfil público</span>
              <AppIcon name="chevron-right" class="h-4 w-4 text-fg-muted" />
            </RouterLink>

            <div>
              <button
                type="button"
                class="flex w-full items-center justify-between p-4 text-left text-sm font-semibold text-fg transition hover:bg-surface-2 focus:outline-none focus-visible:bg-surface-2"
                :aria-expanded="showPasswordForm"
                aria-controls="password-form"
                @click="showPasswordForm = !showPasswordForm"
              >
                <span class="flex items-center gap-3.5"><AppIcon name="lock" class="text-primary" /> Senha e segurança</span>
                <AppIcon name="chevron-down" class="h-4 w-4 text-fg-muted transition-transform" :class="showPasswordForm ? 'rotate-180' : ''" />
              </button>
              <form v-if="showPasswordForm" id="password-form" class="space-y-4 border-t border-border bg-surface-2/50 p-4" novalidate @submit.prevent="savePassword">
                <p class="text-xs font-medium leading-relaxed text-fg-muted">
                  Contas criadas com o Google não têm senha definida. Para criar uma, use “Esqueci a senha” na tela de login.
                </p>
                <div>
                  <label for="current-password" class="label">Senha atual</label>
                  <input id="current-password" v-model="currentPassword" type="password" autocomplete="current-password" :class="passwordErrors.inputClass('currentPassword')" :aria-invalid="passwordErrors.has('currentPassword')" @input="passwordErrors.clear('currentPassword')" />
                  <FieldError id="currentPassword-error" :message="passwordErrors.errors.currentPassword" />
                </div>
                <div>
                  <label for="new-password" class="label">Nova senha</label>
                  <input id="new-password" v-model="newPassword" type="password" autocomplete="new-password" :class="passwordErrors.inputClass('newPassword')" :aria-invalid="passwordErrors.has('newPassword')" @input="passwordErrors.clear('newPassword')" />
                  <FieldError id="newPassword-error" :message="passwordErrors.errors.newPassword" />
                </div>
                <div>
                  <label for="confirm-new-password" class="label">Confirmar nova senha</label>
                  <input id="confirm-new-password" v-model="confirmPassword" type="password" autocomplete="new-password" :class="passwordErrors.inputClass('confirmPassword')" :aria-invalid="passwordErrors.has('confirmPassword')" @input="passwordErrors.clear('confirmPassword')" />
                  <FieldError id="confirmPassword-error" :message="passwordErrors.errors.confirmPassword" />
                </div>
                <div class="flex justify-end gap-2">
                  <button type="button" class="btn btn-ghost btn-sm" @click="showPasswordForm = false">Cancelar</button>
                  <button type="submit" :disabled="savingPassword" class="btn btn-primary btn-sm">{{ savingPassword ? 'Salvando...' : 'Alterar senha' }}</button>
                </div>
              </form>
            </div>
          </div>
        </section>

        <section class="space-y-3" aria-labelledby="appearance-title">
          <h2 id="appearance-title" class="section-title pl-1">Aparência</h2>
          <div class="card space-y-5 p-4">
            <div class="space-y-2">
              <p class="text-sm font-semibold text-fg">Tema</p>
              <SegmentedControl :model-value="theme" :options="themeOptions" label="Tema da interface" @update:model-value="(value) => setTheme(value as 'light' | 'dark' | 'system')" />
              <p class="text-xs font-medium text-fg-muted">{{ THEME_OPTIONS.find((option) => option.value === theme)?.description }}</p>
            </div>
            <div class="space-y-2">
              <p class="text-sm font-semibold text-fg">Tamanho da fonte</p>
              <SegmentedControl :model-value="fontScale" :options="fontOptions" label="Tamanho da fonte" @update:model-value="(value) => setFontScale(value as 'small' | 'medium' | 'large')" />
              <p class="text-xs font-medium text-fg-muted">Vale para todas as telas. Você também pode mudar pelo ícone de aparência no menu.</p>
            </div>
          </div>
        </section>
      </div>

      <div class="space-y-8">
        <section id="leitura" class="scroll-mt-24 space-y-3" aria-labelledby="reading-title">
          <h2 id="reading-title" class="section-title pl-1">Preferências de leitura</h2>
          <div class="card space-y-5 p-4">
            <div class="space-y-2">
              <p class="text-sm font-semibold text-fg">Meta mensal de livros</p>
              <div class="flex items-center gap-3">
                <button type="button" class="icon-btn border border-border" aria-label="Diminuir meta" @click="adjustGoal(-1)"><AppIcon name="minus" /></button>
                <input v-model.number="goalDraft" type="number" min="1" max="100" class="input w-20 py-2 text-center text-lg font-bold" aria-label="Meta mensal de livros" @change="goalDraft = Math.min(100, Math.max(1, Number(goalDraft) || 1))" />
                <button type="button" class="icon-btn border border-border" aria-label="Aumentar meta" @click="adjustGoal(1)"><AppIcon name="plus" /></button>
                <span class="text-xs font-medium text-fg-muted">livros por mês</span>
              </div>
            </div>

            <div class="space-y-2">
              <p class="text-sm font-semibold text-fg">Gêneros favoritos <span class="text-xs font-medium text-fg-muted">({{ genresDraft.length }}/{{ MAX_GENRES }})</span></p>
              <p class="text-xs font-medium text-fg-muted">Usados pelo Readex AI para personalizar perfil e recomendações.</p>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="genre in [...GENRE_OPTIONS, ...genresDraft.filter((item) => !GENRE_OPTIONS.includes(item))]"
                  :key="genre"
                  type="button"
                  class="chip"
                  :class="genresDraft.includes(genre) ? 'chip-active' : ''"
                  :aria-pressed="genresDraft.includes(genre)"
                  @click="toggleGenre(genre)"
                >
                  {{ genre }}
                </button>
              </div>
              <form class="flex gap-2" @submit.prevent="addCustomGenre">
                <label for="custom-genre" class="sr-only">Adicionar outro gênero</label>
                <input id="custom-genre" v-model="customGenre" type="text" maxlength="40" placeholder="Outro gênero" class="input py-2 text-xs" />
                <button type="submit" class="btn btn-secondary btn-sm shrink-0">Adicionar</button>
              </form>
            </div>

            <div class="flex justify-end">
              <button type="button" :disabled="!readingDirty || savingReading" class="btn btn-primary btn-sm" @click="saveReadingPreferences">
                {{ savingReading ? 'Salvando...' : 'Salvar preferências' }}
              </button>
            </div>
          </div>
        </section>

        <section class="space-y-3" aria-labelledby="privacy-title">
          <h2 id="privacy-title" class="section-title pl-1">Privacidade e dados</h2>
          <div class="card space-y-4 p-4">
            <ul class="space-y-2 text-xs leading-relaxed text-fg-muted">
              <li class="flex gap-2"><AppIcon name="shield" class="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>Guardamos nome, e-mail, estante, progresso, resenhas e quem você segue. Sua senha é armazenada apenas com hash.</span></li>
              <li class="flex gap-2"><AppIcon name="sparkles" class="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>O Readex AI recebe seu primeiro nome, sua meta, seus gêneros favoritos, sua estante e suas resenhas para responder, nunca sua senha ou e-mail.</span></li>
              <li class="flex gap-2"><AppIcon name="monitor" class="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>Tema e tamanho da fonte ficam salvos somente neste dispositivo.</span></li>
            </ul>
            <RouterLink to="/privacidade" class="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-primary hover:underline">
              Ler a Política de Privacidade
              <AppIcon name="arrow-right" class="h-4 w-4" />
            </RouterLink>
            <div class="flex flex-wrap gap-2 border-t border-border pt-4">
              <button v-if="assistantEnabled" type="button" :disabled="clearingAi" class="btn btn-secondary btn-sm" @click="clearAssistantHistory">
                <AppIcon name="trash" class="h-4 w-4" />
                {{ clearingAi ? 'Apagando...' : 'Apagar histórico do assistente' }}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" @click="handleLogout">
                <AppIcon name="logout" class="h-4 w-4" />
                Sair da conta
              </button>
            </div>
          </div>
        </section>

        <section class="space-y-3" aria-labelledby="danger-title">
          <h2 id="danger-title" class="section-title pl-1 !text-danger">Zona de perigo</h2>
          <div class="card flex flex-col gap-3 border-danger/30 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-xs leading-relaxed text-fg-muted">Excluir a conta apaga tudo de forma permanente, inclusive resenhas e histórico de IA.</p>
            <button type="button" :disabled="deletingAccount" class="btn btn-danger btn-sm shrink-0" @click="handleDeleteAccount">
              {{ deletingAccount ? 'Excluindo...' : 'Excluir conta' }}
            </button>
          </div>
        </section>
      </div>
    </div>

    <AppModal :open="showEditModal" title="Editar perfil" description="Como você aparece para a comunidade." @close="closeEditModal">
      <form id="edit-profile-form" class="space-y-5" novalidate @submit.prevent="saveProfile">
        <div class="space-y-3">
          <p class="label">Foto de perfil</p>
          <div class="flex items-center gap-4">
            <UserAvatar :src="editAvatar" :name="editName || 'Leitor'" size-class="h-16 w-16" />
            <div class="space-y-1">
              <label class="btn btn-secondary btn-sm cursor-pointer">
                <AppIcon name="upload" class="h-4 w-4" />
                Enviar imagem
                <input type="file" accept="image/*" class="sr-only" @change="handleAvatarUpload" />
              </label>
              <p class="text-[11px] font-medium text-fg-muted">A imagem é reduzida para 192px antes de salvar.</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2" role="group" aria-label="Avatares padrão">
            <button
              v-for="preset in AVATAR_PRESETS"
              :key="preset.id"
              type="button"
              class="h-11 w-11 overflow-hidden rounded-full border-2 bg-surface-2 transition hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              :class="editAvatar === presetValue(preset.id) ? 'border-accent' : 'border-border'"
              :aria-pressed="editAvatar === presetValue(preset.id)"
              :aria-label="`Usar avatar: ${preset.label}`"
              @click="editAvatar = presetValue(preset.id)"
            >
              <img :src="preset.src" alt="" class="h-full w-full object-contain p-1" />
            </button>
          </div>
        </div>

        <div>
          <label for="edit-name" class="label">Nome completo</label>
          <input id="edit-name" v-model="editName" type="text" maxlength="120" autocomplete="name" data-autofocus :class="profileErrors.inputClass('name')" :aria-invalid="profileErrors.has('name')" @input="profileErrors.clear('name')" />
          <FieldError id="name-error" :message="profileErrors.errors.name" />
        </div>

        <div>
          <label for="edit-handle" class="label">Nome de usuário</label>
          <div class="relative">
            <span class="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-bold text-fg-muted">@</span>
            <input id="edit-handle" v-model="editHandle" type="text" maxlength="31" autocomplete="username" placeholder="seu.nome" :class="profileErrors.inputClass('handle')" class="pl-9" :aria-invalid="profileErrors.has('handle')" @input="profileErrors.clear('handle')" />
          </div>
          <FieldError id="handle-error" :message="profileErrors.errors.handle" />
        </div>

        <div>
          <label for="edit-bio" class="label">Biografia</label>
          <textarea id="edit-bio" v-model="editBio" rows="3" maxlength="280" placeholder="Fale um pouco sobre você e suas leituras." :class="profileErrors.inputClass('bio')" class="resize-none" :aria-invalid="profileErrors.has('bio')" @input="profileErrors.clear('bio')"></textarea>
          <div class="mt-1 flex items-center justify-between">
            <FieldError id="bio-error" :message="profileErrors.errors.bio" />
            <span class="ml-auto text-[11px] font-semibold text-fg-muted">{{ editBio.length }}/280</span>
          </div>
        </div>
      </form>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="closeEditModal">Cancelar</button>
        <button type="submit" form="edit-profile-form" :disabled="savingProfile" class="btn btn-primary">{{ savingProfile ? 'Salvando...' : 'Salvar alterações' }}</button>
      </template>
    </AppModal>
  </div>
</template>
