<script setup lang="ts">
import { computed, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { timeAgo } from '@/lib/relativeTime'
import { getApiErrorMessage } from '@/services/api'
import { followBack, followerNotices, markFollowerNoticesSeen, unseenFollowers } from '@/services/followerNotices'
import AppIcon from '../ui/AppIcon.vue'
import AppModal from '../ui/AppModal.vue'
import UserAvatar from '../ui/UserAvatar.vue'

defineOptions({ name: 'FollowerNotices' })

withDefaults(defineProps<{ variant?: 'icon' | 'row' }>(), { variant: 'icon' })

const MAX_BADGE_COUNT = 9

const toast = useToast()
const open = ref(false)
const followsInProgress = ref(new Set<string>())

const badge = computed(() => (unseenFollowers.value > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(unseenFollowers.value)))

const label = computed(() => {
  if (unseenFollowers.value === 0) return 'Avisos'
  return unseenFollowers.value === 1 ? 'Avisos: 1 novo' : `Avisos: ${unseenFollowers.value} novos`
})

const openNotices = () => {
  open.value = true
  void markFollowerNoticesSeen()
}

const setFollowInProgress = (followerId: string, inProgress: boolean) => {
  const next = new Set(followsInProgress.value)
  if (inProgress) next.add(followerId)
  else next.delete(followerId)
  followsInProgress.value = next
}

const follow = async (followerId: string) => {
  setFollowInProgress(followerId, true)
  try {
    await followBack(followerId)
  } catch (error) {
    toast.error(getApiErrorMessage(error, 'Não foi possível seguir agora. Tente de novo.'))
  } finally {
    setFollowInProgress(followerId, false)
  }
}
</script>

<template>
  <button
    v-if="variant === 'icon'"
    type="button"
    class="icon-btn relative text-fg-muted hover:text-primary"
    aria-haspopup="dialog"
    :aria-label="label"
    title="Avisos"
    @click="openNotices"
  >
    <AppIcon name="bell" />
    <span
      v-if="unseenFollowers > 0"
      class="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-danger-fg"
      aria-hidden="true"
    >
      {{ badge }}
    </span>
  </button>
  <button
    v-else
    type="button"
    class="flex w-full cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 text-left text-sm font-medium text-fg-muted transition hover:bg-primary/10 hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    aria-haspopup="dialog"
    :aria-label="label"
    @click="openNotices"
  >
    <AppIcon name="bell" class="h-5 w-5" />
    <span class="flex-1">Avisos</span>
    <span
      v-if="unseenFollowers > 0"
      class="flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-bold leading-none text-danger-fg"
      aria-hidden="true"
    >
      {{ badge }}
    </span>
  </button>

  <AppModal :open="open" title="Avisos" description="Quem começou a seguir você." size="sm" @close="open = false">
    <p v-if="followerNotices.length === 0" class="py-6 text-center text-sm font-medium text-fg-muted">
      Nenhum aviso por enquanto. Quando alguém seguir você, aparece aqui.
    </p>
    <ul v-else class="-mx-2 space-y-1">
      <li
        v-for="notice in followerNotices"
        :key="notice.follower.id"
        class="flex items-center gap-2 rounded-xl px-2 py-2"
        :class="notice.unseen ? 'bg-primary/5' : ''"
      >
        <RouterLink
          :to="`/leitores/${notice.follower.id}`"
          class="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-lg transition hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="open = false"
        >
          <UserAvatar :src="notice.follower.avatarUrl" :name="notice.follower.name" size-class="h-10 w-10" />
          <span class="min-w-0 flex-1">
            <span class="block text-sm leading-snug text-fg">
              <strong class="font-bold">{{ notice.follower.name }}</strong> começou a seguir você
            </span>
            <span class="mt-0.5 block text-xs font-medium text-fg-muted">
              <span v-if="notice.unseen" class="font-bold text-primary">Novo · </span>{{ timeAgo(notice.followedAt) }}
            </span>
          </span>
        </RouterLink>
        <span v-if="notice.followedBack" class="inline-flex shrink-0 items-center gap-1 px-2 text-xs font-bold text-fg-muted">
          <AppIcon name="check" class="h-4 w-4" />
          Seguindo
        </span>
        <button
          v-else
          type="button"
          class="btn btn-secondary btn-sm min-h-[44px] shrink-0 sm:min-h-[36px]"
          :disabled="followsInProgress.has(notice.follower.id)"
          :aria-label="`Seguir ${notice.follower.name} de volta`"
          @click="follow(notice.follower.id)"
        >
          Seguir de volta
        </button>
      </li>
    </ul>
  </AppModal>
</template>
