import { describe, expect, it } from 'vitest'
import { largeCoverUrl } from './coverImage'

describe('largeCoverUrl', () => {
  it('troca a capa média do Project Gutenberg pela capa em alta resolução', () => {
    expect(largeCoverUrl('https://www.gutenberg.org/cache/epub/1513/pg1513.cover.medium.jpg')).toBe(
      'https://www.gutenberg.org/cache/epub/1513/images/cover.jpg',
    )
  })

  it('troca a capa média do Open Library pela grande, sem aceitar imagem em branco', () => {
    expect(largeCoverUrl('https://covers.openlibrary.org/b/id/8739161-M.jpg')).toBe('https://covers.openlibrary.org/b/id/8739161-L.jpg?default=false')
  })

  it('mantém a capa de outras origens como está', () => {
    const google = 'https://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=1'

    expect(largeCoverUrl(google)).toBe(google)
  })
})
