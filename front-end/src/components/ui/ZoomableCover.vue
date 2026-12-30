<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { largeCoverUrl } from '@/lib/coverImage'
import AppIcon from './AppIcon.vue'
import AppModal from './AppModal.vue'
import BookCover from './BookCover.vue'

defineOptions({ name: 'ZoomableCover' })

type EnlargedSource = 'large' | 'original' | 'unavailable'

const props = withDefaults(
  defineProps<{
    src?: string | null
    title: string
    author?: string
    sizeClass?: string
    rounded?: string
  }>(),
  { src: '', author: '', sizeClass: 'w-16 h-24', rounded: 'rounded-lg' },
)

const open = ref(false)
const enlargedSource = ref<EnlargedSource>('large')

const cover = computed(() => props.src ?? '')
const enlargedUrl = computed(() => (enlargedSource.value === 'large' ? largeCoverUrl(cover.value) : cover.value))

const fallBack = () => {
  const alreadyOriginal = enlargedSource.value === 'original' || enlargedUrl.value === cover.value
  enlargedSource.value = alreadyOriginal ? 'unavailable' : 'original'
}

watch(cover, () => {
  enlargedSource.value = 'large'
})
</script>

<template>
  <BookCover v-if="!cover" :title="title" :size-class="sizeClass" :rounded="rounded" />
  <template v-else>
    <button
      type="button"
      class="group relative shrink-0 cursor-zoom-in transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      :class="rounded"
      :aria-label="`Ampliar a capa de ${title}`"
      @click="open = true"
    >
      <BookCover :src="cover" :title="title" :size-class="sizeClass" :rounded="rounded" eager />
      <span
        class="pointer-events-none absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-80 transition group-hover:opacity-100 group-focus-visible:opacity-100"
        aria-hidden="true"
      >
        <AppIcon name="expand" class="h-4 w-4" />
      </span>
    </button>

    <AppModal :open="open" :title="title" :description="author" size="lg" @close="open = false">
      <p v-if="enlargedSource === 'unavailable'" role="alert" class="py-8 text-center text-sm font-medium text-fg-muted">
        Não foi possível carregar a capa agora.
      </p>
      <img
        v-else
        :key="enlargedUrl"
        :src="enlargedUrl"
        :alt="`Capa ampliada de ${title}`"
        class="mx-auto h-auto w-[min(100%,28rem,calc(70dvh*2/3))] rounded-xl border border-border"
        @error="fallBack"
      />
    </AppModal>
  </template>
</template>
