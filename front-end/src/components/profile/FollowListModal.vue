<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getApiErrorMessage } from '@/services/api'
import { usersApi, type PublicUser } from '@/services/users'
import { userId as currentUserId } from '@/store/userStore'
import AppModal from '../ui/AppModal.vue'
import UserAvatar from '../ui/UserAvatar.vue'

export type FollowListKind = 'followers' | 'following'

defineOptions({ name: 'FollowListModal' })

const props = defineProps<{ userId: string; kind: FollowListKind | null; isOwn: boolean }>()
const emit = defineEmits<{ close: [] }>()

const TITLES: Record<FollowListKind, string> = { followers: 'Seguidores', following: 'Seguindo' }
const EMPTY_OWN: Record<FollowListKind, string> = {
  followers: 'Ninguém segue você ainda. Quando alguém seguir, aparece aqui.',
  following: 'Você ainda não segue ninguém. Encontre leitores na Comunidade.',
}
const EMPTY_OTHER: Record<FollowListKind, string> = {
  followers: 'Este leitor ainda não tem seguidores.',
  following: 'Este leitor ainda não segue ninguém.',
}

const readers = ref<PublicUser[]>([])
const loading = ref(false)
const errorMessage = ref('')
const shownKind = ref<FollowListKind>('followers')

const title = computed(() => TITLES[shownKind.value])
const emptyMessage = computed(() => (props.isOwn ? EMPTY_OWN : EMPTY_OTHER)[shownKind.value])

const profilePath = (reader: PublicUser) => (reader.id === currentUserId.value ? '/perfil' : `/leitores/${reader.id}`)

const fetchReaders = async (kind: FollowListKind): Promise<PublicUser[]> => {
  if (kind === 'followers') {
    const { data } = await usersApi.followersOf(props.userId)
    return data.flatMap((edge) => (edge.follower ? [edge.follower] : []))
  }
  const { data } = await usersApi.followingOf(props.userId)
  return data.flatMap((edge) => (edge.following ? [edge.following] : []))
}

const load = async () => {
  const kind = props.kind
  if (!kind) return
  shownKind.value = kind
  loading.value = true
  errorMessage.value = ''
  readers.value = []
  try {
    const loaded = await fetchReaders(kind)
    if (props.kind === kind) readers.value = loaded
  } catch (error) {
    if (props.kind === kind) errorMessage.value = getApiErrorMessage(error, 'Não foi possível carregar a lista.')
  } finally {
    if (props.kind === kind) loading.value = false
  }
}

watch(() => props.kind, load)
</script>

<template>
  <AppModal :open="kind !== null" :title="title" size="sm" @close="emit('close')">
    <ul v-if="loading" class="space-y-3" aria-busy="true" aria-label="Carregando a lista">
      <li v-for="n in 3" :key="n" class="flex items-center gap-3">
        <span class="skeleton h-10 w-10 rounded-full"></span>
        <span class="skeleton h-4 flex-1"></span>
      </li>
    </ul>
    <div v-else-if="errorMessage" class="space-y-3 py-4 text-center" role="alert">
      <p class="text-sm font-medium text-fg-muted">{{ errorMessage }}</p>
      <button type="button" class="btn btn-secondary btn-sm" @click="load">Tentar novamente</button>
    </div>
    <p v-else-if="readers.length === 0" class="py-6 text-center text-sm font-medium text-fg-muted">{{ emptyMessage }}</p>
    <ul v-else class="-mx-2 space-y-1">
      <li v-for="reader in readers" :key="reader.id">
        <RouterLink
          :to="profilePath(reader)"
          class="flex min-h-[44px] items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="emit('close')"
        >
          <UserAvatar :src="reader.avatarUrl" :name="reader.name" size-class="h-10 w-10" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-bold leading-snug text-fg">{{ reader.name }}</span>
            <span v-if="reader.handle" class="block truncate text-xs font-medium text-fg-muted">@{{ reader.handle }}</span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </AppModal>
</template>
