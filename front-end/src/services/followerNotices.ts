import { ref } from 'vue'
import { responseStatus } from './api'
import { usersApi, type FollowerNotice } from './users'

const REFRESH_INTERVAL_MS = 60_000
const ALREADY_FOLLOWING_STATUS = 409

export const followerNotices = ref<FollowerNotice[]>([])
export const unseenFollowers = ref(0)

let watching = false

function clearFollowerNotices() {
  followerNotices.value = []
  unseenFollowers.value = 0
}

export async function refreshFollowerNotices(): Promise<void> {
  try {
    const { data } = await usersApi.recentFollowers()
    if (!watching) return
    followerNotices.value = data.followers
    unseenFollowers.value = data.unseenCount
  } catch {
    return
  }
}

export async function markFollowerNoticesSeen(): Promise<void> {
  const newest = followerNotices.value[0]
  if (!newest || unseenFollowers.value === 0) return
  unseenFollowers.value = 0
  try {
    await usersApi.markFollowersSeen(newest.followedAt)
  } catch {
    return
  }
}

function markFollowedBack(followerId: string) {
  followerNotices.value = followerNotices.value.map((notice) =>
    notice.follower.id === followerId ? { ...notice, followedBack: true } : notice,
  )
}

export async function followBack(followerId: string): Promise<void> {
  try {
    await usersApi.follow(followerId)
  } catch (error) {
    if (responseStatus(error) !== ALREADY_FOLLOWING_STATUS) throw error
  }
  markFollowedBack(followerId)
}

export function watchFollowerNotices(): () => void {
  const refreshWhenVisible = () => {
    if (document.visibilityState === 'visible') void refreshFollowerNotices()
  }

  watching = true
  void refreshFollowerNotices()
  const timer = window.setInterval(refreshWhenVisible, REFRESH_INTERVAL_MS)
  document.addEventListener('visibilitychange', refreshWhenVisible)

  return () => {
    watching = false
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', refreshWhenVisible)
    clearFollowerNotices()
  }
}
