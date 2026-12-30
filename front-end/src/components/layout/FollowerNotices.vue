<script setup lang="ts">
import { computed, ref } from 'vue'
import { timeAgo } from '@/lib/relativeTime'
import { followerNotices, markFollowerNoticesSeen, unseenFollowers } from '@/services/followerNotices'
import AppIcon from '../ui/AppIcon.vue'
import AppModal from '../ui/AppModal.vue'
import UserAvatar from '../ui/UserAvatar.vue'

defineOptions({ name: 'FollowerNotices' })

withDefaults(defineProps<{ variant?: 'icon' | 'row' }>(), { variant: 'icon' })

const MAX_BADGE_COUNT = 9

const open = ref(false)

const badge = computed(() => (unseenFollowers.value > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(unseenFollowers.value)))

const label = computed(() => {
  if (unseenFollowers.value === 0) return 'Avisos'
  return unseenFollowers.value === 1 ? 'Avisos: 1 novo' : `Avisos: ${unseenFollowers.value} novos`
})

const openNotices = () => {
  open.value = true
  void markFollowerNoticesSeen()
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
      <li v-for="notice in followerNotices" :key="notice.follower.id">
        <RouterLink
          :to="`/leitores/${notice.follower.id}`"
          class="flex min-h-[56px] items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          :class="notice.unseen ? 'bg-primary/5' : ''"
          @click="open = false"
        >
          <UserAvatar :src="notice.follower.avatarUrl" :name="notice.follower.name" size-class="h-10 w-10" />
          <span class="min-w-0 flex-1">
            <span class="block text-sm leading-snug text-fg">
              <strong class="font-bold">{{ notice.follower.name }}</strong> começou a seguir você
            </span>
            <span class="mt-0.5 block text-xs font-medium text-fg-muted">{{ timeAgo(notice.followedAt) }}</span>
          </span>
          <span v-if="notice.unseen" class="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">Novo</span>
        </RouterLink>
      </li>
    </ul>
  </AppModal>
</template>
