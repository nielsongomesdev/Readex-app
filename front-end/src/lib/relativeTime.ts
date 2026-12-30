const MINUTE_MS = 60_000
const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24
const DAYS_SHOWN_AS_RELATIVE = 30

export function timeAgo(value: string, now: number = Date.now()): string {
  const minutes = Math.floor((now - new Date(value).getTime()) / MINUTE_MS)
  if (minutes < 1) return 'agora'
  if (minutes < MINUTES_PER_HOUR) return `há ${minutes} min`
  const hours = Math.floor(minutes / MINUTES_PER_HOUR)
  if (hours < HOURS_PER_DAY) return `há ${hours} h`
  const days = Math.floor(hours / HOURS_PER_DAY)
  if (days < DAYS_SHOWN_AS_RELATIVE) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
  return new Date(value).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}
