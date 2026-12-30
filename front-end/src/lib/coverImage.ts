const GUTENBERG_MEDIUM_COVER = /^https:\/\/www\.gutenberg\.org\/cache\/epub\/(\d+)\/pg\d+\.cover\.medium\.jpg$/
const OPEN_LIBRARY_MEDIUM_COVER = /^(https:\/\/covers\.openlibrary\.org\/b\/id\/\d+)-M\.jpg$/

export function largeCoverUrl(cover: string): string {
  const gutenberg = cover.match(GUTENBERG_MEDIUM_COVER)
  if (gutenberg) return `https://www.gutenberg.org/cache/epub/${gutenberg[1]}/images/cover.jpg`
  const openLibrary = cover.match(OPEN_LIBRARY_MEDIUM_COVER)
  if (openLibrary) return `${openLibrary[1]}-L.jpg?default=false`
  return cover
}
