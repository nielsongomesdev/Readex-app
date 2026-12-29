export const RECENT_SEARCHES_KEY = 'recent-searches'

export function clearRecentSearches() {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY)
  } catch {
    return
  }
}
