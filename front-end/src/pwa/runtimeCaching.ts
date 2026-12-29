const DAY_SECONDS = 60 * 60 * 24
const BOOK_ID = '[A-Za-z0-9_-]+'

export const DEFAULT_API_URL = 'http://localhost:3333'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function apiRoute(apiUrl: string, path: string): RegExp {
  return new RegExp(`^${escapeRegExp(new URL(apiUrl).origin)}${path}$`)
}

export function readingTextPattern(apiUrl: string): RegExp {
  return apiRoute(apiUrl, `/reading/${BOOK_ID}/text`)
}

export function readingAvailabilityPattern(apiUrl: string): RegExp {
  return apiRoute(apiUrl, `/reading/${BOOK_ID}`)
}

export function buildRuntimeCaching(apiUrl: string) {
  return [
    {
      urlPattern: readingTextPattern(apiUrl),
      handler: 'CacheFirst' as const,
      options: {
        cacheName: 'reading-texts',
        expiration: { maxEntries: 40, maxAgeSeconds: DAY_SECONDS * 30 },
        cacheableResponse: { statuses: [200] },
      },
    },
    {
      urlPattern: readingAvailabilityPattern(apiUrl),
      handler: 'NetworkFirst' as const,
      options: {
        cacheName: 'reading-availability',
        networkTimeoutSeconds: 10,
        expiration: { maxEntries: 100, maxAgeSeconds: DAY_SECONDS * 7 },
        cacheableResponse: { statuses: [200] },
      },
    },
    {
      urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
      handler: 'StaleWhileRevalidate' as const,
      options: { cacheName: 'google-fonts-stylesheets' },
    },
    {
      urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
      handler: 'CacheFirst' as const,
      options: {
        cacheName: 'google-fonts-webfonts',
        expiration: { maxEntries: 20, maxAgeSeconds: DAY_SECONDS * 365 },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
    {
      urlPattern: /^https:\/\/(books\.google\.com|covers\.openlibrary\.org|www\.gutenberg\.org\/cache\/epub)\/.*/i,
      handler: 'CacheFirst' as const,
      options: {
        cacheName: 'book-covers',
        expiration: { maxEntries: 200, maxAgeSeconds: DAY_SECONDS * 30 },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
  ]
}
